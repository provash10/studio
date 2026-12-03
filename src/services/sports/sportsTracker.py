import argparse
import json
import math
import os
import sys
import cv2
import numpy as np


def smooth_points(points, window=5):
    """Smooth missing (None) coordinates via interpolation and moving average."""
    n = len(points)
    if n == 0:
        return []

    xs = [p[0] if p is not None else np.nan for p in points]
    ys = [p[1] if p is not None else np.nan for p in points]
    rs = [p[2] if p is not None else np.nan for p in points]

    idx = np.arange(n)
    valid = ~np.isnan(xs)
    if not np.any(valid):
        return [None] * n

    # Linear interpolation only across gaps <= 24 frames (~0.8s)
    xs_arr = np.array(xs, dtype=np.float64)
    ys_arr = np.array(ys, dtype=np.float64)
    rs_arr = np.array(rs, dtype=np.float64)

    valid_indices = np.where(valid)[0]
    out_points = [None] * n
    for i in range(len(valid_indices)):
        a = valid_indices[i]
        out_points[a] = (xs_arr[a], ys_arr[a], rs_arr[a])
        if i + 1 < len(valid_indices):
            b = valid_indices[i + 1]
            if b - a <= 24:
                for k in range(a + 1, b):
                    t = (k - a) / float(b - a)
                    out_points[k] = (
                        xs_arr[a] + (xs_arr[b] - xs_arr[a]) * t,
                        ys_arr[a] + (ys_arr[b] - ys_arr[a]) * t,
                        rs_arr[a] + (rs_arr[b] - rs_arr[a]) * t,
                    )

    # Moving average smoothing over contiguous segments
    half = max(1, window // 2)
    smoothed = [None] * n
    for i in range(n):
        if out_points[i] is None:
            continue
        sx, sy, sr, cnt = 0.0, 0.0, 0.0, 0
        for j in range(max(0, i - half), min(n, i + half + 1)):
            if out_points[j] is not None:
                sx += out_points[j][0]
                sy += out_points[j][1]
                sr += out_points[j][2]
                cnt += 1
        if cnt > 0:
            smoothed[i] = (sx / cnt, sy / cnt, max(8.0, sr / cnt))
    return smoothed


def filter_ball_outliers(raw_balls, max_jump_px):
    """Reject isolated false-positive ball detections that jump unrealistically in 1 step."""
    cleaned = list(raw_balls)
    n = len(cleaned)
    last_good = None
    last_idx = -999
    for i in range(n):
        b = cleaned[i]
        if b is None:
            continue
        if last_good is not None and (i - last_idx) <= 6:
            dist = math.hypot(b[0] - last_good[0], b[1] - last_good[1])
            allowed = max_jump_px * max(1, (i - last_idx) * 0.45)
            if dist > allowed:
                # Confirm if next frame agrees with this jump (camera cut)
                confirmed = False
                for j in range(i + 1, min(n, i + 4)):
                    if cleaned[j] is not None and math.hypot(cleaned[j][0] - b[0], cleaned[j][1] - b[1]) < max_jump_px * 0.7:
                        confirmed = True
                        break
                if not confirmed:
                    cleaned[i] = None
                    continue
        last_good = b
        last_idx = i
    return cleaned


def draw_ball_circle(img, bx, by, r, frame_idx):
    """Draw animated tactical cyan+gold target ring around the football."""
    ix, iy = int(round(bx)), int(round(by))
    rad = max(14, int(round(r * 1.9)))
    pulse = int(round(3 * math.sin(frame_idx * 0.28)))
    outer_r = rad + 6 + pulse

    # Shadow ring
    cv2.circle(img, (ix, iy), outer_r + 2, (0, 0, 0), 3, cv2.LINE_AA)
    # Bright cyan outer ring + compass ticks
    cv2.circle(img, (ix, iy), outer_r, (255, 229, 0), 2, cv2.LINE_AA)
    # Gold inner target ring
    cv2.circle(img, (ix, iy), rad, (0, 230, 255), 2, cv2.LINE_AA)

    tick = 7
    for ang_deg in (0, 90, 180, 270):
        ang = math.radians(ang_deg + (frame_idx * 4) % 360)
        x1 = int(round(ix + (outer_r - 2) * math.cos(ang)))
        y1 = int(round(iy + (outer_r - 2) * math.sin(ang)))
        x2 = int(round(ix + (outer_r + tick) * math.cos(ang)))
        y2 = int(round(iy + (outer_r + tick) * math.sin(ang)))
        cv2.line(img, (x1, y1), (x2, y2), (0, 230, 255), 2, cv2.LINE_AA)


def draw_trajectory_arrow(img, smoothed_balls, idx, ball_r):
    """Draw trailing breadcrumbs + future lookahead trajectory arrow showing where the ball goes."""
    cur = smoothed_balls[idx]
    if cur is None:
        return

    # 1. Breadcrumb trail from recent frames
    trail_pts = []
    for k in range(max(0, idx - 14), idx + 1, 2):
        if smoothed_balls[k] is not None:
            trail_pts.append((int(round(smoothed_balls[k][0])), int(round(smoothed_balls[k][1]))))
    for i in range(1, len(trail_pts)):
        alpha = i / float(len(trail_pts))
        col = (int(255 * alpha), int(220 * alpha), 0)
        cv2.line(img, trail_pts[i - 1], trail_pts[i], (0, 0, 0), 4, cv2.LINE_AA)
        cv2.line(img, trail_pts[i - 1], trail_pts[i], col, 2, cv2.LINE_AA)

    # 2. Lookahead target (predict/read true path +5..+10 frames ahead)
    target = None
    for look in (8, 6, 4, 2):
        if idx + look < len(smoothed_balls) and smoothed_balls[idx + look] is not None:
            target = smoothed_balls[idx + look]
            break

    if target is None and idx >= 3 and smoothed_balls[idx - 3] is not None:
        prev = smoothed_balls[idx - 3]
        target = (cur[0] + (cur[0] - prev[0]) * 2.2, cur[1] + (cur[1] - prev[1]) * 2.2, cur[2])

    if target is None:
        return

    dx = target[0] - cur[0]
    dy = target[1] - cur[1]
    dist = math.hypot(dx, dy)
    if dist < 6.0:
        return

    ux, uy = dx / dist, dy / dist
    arrow_len = max(36.0, min(115.0, dist * 1.45))
    start_offset = max(16.0, ball_r * 1.9 + 6)
    sx = int(round(cur[0] + ux * start_offset))
    sy = int(round(cur[1] + uy * start_offset))
    ex = int(round(cur[0] + ux * (start_offset + arrow_len)))
    ey = int(round(cur[1] + uy * (start_offset + arrow_len)))

    cv2.arrowedLine(img, (sx, sy), (ex, ey), (0, 0, 0), 6, cv2.LINE_AA, tipLength=0.34)
    cv2.arrowedLine(img, (sx, sy), (ex, ey), (0, 235, 255), 3, cv2.LINE_AA, tipLength=0.34)


def draw_player_markers(img, players, ball, next_ball, frame_idx):
    """Highlight active ball-carrier player with ground ring + overhead icon badge, plus pass target."""
    if not players or ball is None:
        return

    bx, by, br = ball
    scored = []
    for p in players:
        x1, y1, x2, y2 = p
        px = (x1 + x2) * 0.5
        pw = max(10.0, x2 - x1)
        ph = max(20.0, y2 - y1)
        foot_y = y2 - ph * 0.08
        body_y = (y1 + y2) * 0.55
        d_foot = math.hypot(bx - px, by - foot_y)
        d_body = math.hypot(bx - px, by - body_y)
        d = min(d_foot, d_body)
        scored.append((d, p, px, pw, ph, y1, y2))

    scored.sort(key=lambda t: t[0])
    active_dist, active_p, ax, aw, ah, ay1, ay2 = scored[0]

    # Mark active player within reasonable pitch proximity
    if active_dist <= max(90.0, ah * 2.1):
        rx = max(18, int(round(aw * 0.65)))
        ry = max(7, int(round(aw * 0.24)))
        cy = int(round(ay2 - 3))
        cx = int(round(ax))

        # Ground halo ellipse under player's feet
        overlay = img.copy()
        cv2.ellipse(overlay, (cx, cy), (rx, ry), 0, 0, 360, (0, 230, 255), -1, cv2.LINE_AA)
        cv2.addWeighted(overlay, 0.24, img, 0.76, 0, img)
        cv2.ellipse(img, (cx, cy), (rx + 2, ry + 1), 0, 0, 360, (0, 0, 0), 3, cv2.LINE_AA)
        cv2.ellipse(img, (cx, cy), (rx + 2, ry + 1), 0, 0, 360, (0, 230, 255), 2, cv2.LINE_AA)

        # Floating overhead pointer chevron + icon tag
        bob = int(round(3 * math.sin(frame_idx * 0.25)))
        tip_y = max(22, int(round(ay1 - 10 + bob)))
        pts = np.array([[cx, tip_y], [cx - 8, tip_y - 11], [cx + 8, tip_y - 11]], np.int32)
        cv2.fillPoly(img, [pts], (0, 230, 255), cv2.LINE_AA)
        cv2.polylines(img, [pts], True, (0, 0, 0), 2, cv2.LINE_AA)

        tag = "ACTIVE" if active_dist < max(65.0, ah * 1.1) else "NEAR"
        (tw, th), _ = cv2.getTextSize(tag, cv2.FONT_HERSHEY_SIMPLEX, 0.42, 1)
        bx1 = cx - tw // 2 - 6
        by1 = max(4, tip_y - 30)
        cv2.rectangle(img, (bx1, by1), (bx1 + tw + 12, by1 + th + 8), (16, 18, 24), -1)
        cv2.rectangle(img, (bx1, by1), (bx1 + tw + 12, by1 + th + 8), (0, 230, 255), 1)
        cv2.putText(img, tag, (bx1 + 6, by1 + th + 3), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (255, 255, 255), 1, cv2.LINE_AA)

    # Mark next target receiver player if ball arrow points toward someone else
    if next_ball is not None and len(scored) > 1:
        nx, ny, _ = next_ball
        vx, vy = nx - bx, ny - by
        if math.hypot(vx, vy) > 12:
            for d, p2, px2, pw2, ph2, p2y1, p2y2 in scored[1:4]:
                to_p_x, to_p_y = px2 - bx, (p2y2 - ph2 * 0.1) - by
                dot = vx * to_p_x + vy * to_p_y
                if dot > 0 and d <= max(260.0, ah * 3.8):
                    rx2 = max(15, int(round(pw2 * 0.55)))
                    ry2 = max(6, int(round(pw2 * 0.2)))
                    cv2.ellipse(img, (int(round(px2)), int(round(p2y2 - 2))), (rx2, ry2), 0, 0, 360, (255, 229, 0), 2, cv2.LINE_AA)
                    break


def draw_vector_trophy(img, cx, cy, scale=1.0):
    """Draw a bright golden trophy cup icon cleanly in OpenCV (BGR)."""
    s = scale
    gold = (0, 215, 255)
    dark_gold = (0, 155, 215)
    # Cup bowl
    pts = np.array([
        [int(cx - 10 * s), int(cy - 10 * s)],
        [int(cx + 10 * s), int(cy - 10 * s)],
        [int(cx + 6 * s), int(cy + 2 * s)],
        [int(cx - 6 * s), int(cy + 2 * s)],
    ], np.int32)
    cv2.fillPoly(img, [pts], gold, cv2.LINE_AA)
    cv2.polylines(img, [pts], True, (0, 0, 0), 1, cv2.LINE_AA)
    # Handles
    cv2.ellipse(img, (int(cx - 10 * s), int(cy - 5 * s)), (int(4 * s), int(5 * s)), 0, 90, 270, dark_gold, 2, cv2.LINE_AA)
    cv2.ellipse(img, (int(cx + 10 * s), int(cy - 5 * s)), (int(4 * s), int(5 * s)), 0, -90, 90, dark_gold, 2, cv2.LINE_AA)
    # Stem & base
    cv2.line(img, (int(cx), int(cy + 2 * s)), (int(cx), int(cy + 9 * s)), gold, max(2, int(3 * s)), cv2.LINE_AA)
    cv2.rectangle(img, (int(cx - 7 * s), int(cy + 9 * s)), (int(cx + 7 * s), int(cy + 13 * s)), dark_gold, -1)


def draw_vector_ball_icon(img, cx, cy, rad=11, frame_idx=0):
    """Draw a crisp rotating black-and-white vector soccer ball icon."""
    ix, iy = int(cx), int(cy)
    cv2.circle(img, (ix, iy), rad + 1, (0, 0, 0), -1, cv2.LINE_AA)
    cv2.circle(img, (ix, iy), rad, (250, 252, 255), -1, cv2.LINE_AA)
    # Center pentagon + seams
    rot = math.radians((frame_idx * 6) % 360)
    pent = []
    for k in range(5):
        a = rot + k * (2 * math.pi / 5)
        pent.append([int(ix + rad * 0.42 * math.cos(a)), int(iy + rad * 0.42 * math.sin(a))])
        ox = int(ix + rad * 0.92 * math.cos(a))
        oy = int(iy + rad * 0.92 * math.sin(a))
        cv2.line(img, (pent[-1][0], pent[-1][1]), (ox, oy), (30, 35, 45), 1, cv2.LINE_AA)
    cv2.fillPoly(img, [np.array(pent, np.int32)], (25, 30, 38), cv2.LINE_AA)


def draw_sparkle_star(img, cx, cy, size, color):
    """Draw a crisp 4-point celebration sparkle star."""
    ix, iy = int(cx), int(cy)
    pts = np.array([
        [ix, iy - size],
        [ix + max(2, size // 4), iy - max(2, size // 4)],
        [ix + size, iy],
        [ix + max(2, size // 4), iy + max(2, size // 4)],
        [ix, iy + size],
        [ix - max(2, size // 4), iy + max(2, size // 4)],
        [ix - size, iy],
        [ix - max(2, size // 4), iy - max(2, size // 4)],
    ], np.int32)
    cv2.fillPoly(img, [pts], color, cv2.LINE_AA)


def draw_goal_celebration(img, frame_idx, w, h):
    """Render joyful celebratory icons: animated confetti burst, trophy, soccer ball, sparkles & banner."""
    # 1. Animated multi-color confetti & twinkling stars around edges and upper stage
    palette = [
        (0, 230, 255),   # Gold
        (255, 229, 0),   # Cyan
        (140, 255, 90),  # Emerald
        (180, 90, 255),  # Festive magenta
        (255, 255, 255), # White
    ]
    for k in range(18):
        col = palette[k % len(palette)]
        # Deterministic lively swirling trajectories
        px = int(((k * 137 + frame_idx * (3 + (k % 4))) % max(60, w - 40)) + 20)
        py = int(((k * 67 + frame_idx * (4 + (k % 3))) % max(80, int(h * 0.42))) + 18)
        if k % 3 == 0:
            star_sz = 6 + int(3 * abs(math.sin(frame_idx * 0.25 + k)))
            draw_sparkle_star(img, px, py, star_sz, col)
        else:
            ang = frame_idx * 0.18 + k
            dx = int(round(8 * math.cos(ang)))
            dy = int(round(5 * math.sin(ang)))
            cv2.line(img, (px - dx, py - dy), (px + dx, py + dy), col, 3, cv2.LINE_AA)

    # 2. Celebratory golden border shimmer
    pulse_thick = 3 + int(round(2 * abs(math.sin(frame_idx * 0.2))))
    cv2.rectangle(img, (3, 3), (w - 3, h - 3), (0, 220, 255), pulse_thick)

    # 3. Joyful animated Banner with Trophy + Soccer Ball Icons
    bounce = int(round(4 * math.sin(frame_idx * 0.35)))
    bw = min(w - 28, 340)
    bx = max(14, (w - bw) // 2)
    by = 52 + bounce
    bh = 48

    overlay = img.copy()
    cv2.rectangle(overlay, (bx, by), (bx + bw, by + bh), (14, 22, 34), -1)
    cv2.addWeighted(overlay, 0.88, img, 0.12, 0, img)
    cv2.rectangle(img, (bx, by), (bx + bw, by + bh), (0, 225, 255), 2)

    draw_vector_ball_icon(img, bx + 26, by + bh // 2, rad=12, frame_idx=frame_idx)
    draw_vector_trophy(img, bx + bw - 26, by + bh // 2, scale=1.05)

    cv2.putText(img, "GOAL!!  CELEBRATION!", (bx + 48, by + 31), cv2.FONT_HERSHEY_SIMPLEX, 0.68, (0, 235, 255), 2, cv2.LINE_AA)
    draw_sparkle_star(img, bx - 10, by + 6, 8, (0, 230, 255))
    draw_sparkle_star(img, bx + bw + 10, by + bh - 6, 8, (255, 229, 0))


def draw_hud_badges(img, t_sec, ball_found, is_goal_moment, is_replay, frame_idx=0, replay_label="INSTANT REPLAY 0.5x"):
    """Draw consistent per-second tactical status, joyful goal celebration icons, and replay watermark."""
    h, w = img.shape[:2]

    # Top-left live tactical tracker status pill
    sec_i = int(t_sec)
    status_txt = f"TRACKING LIVE  {sec_i // 60:02d}:{sec_i % 60:02d}"
    dot_col = (0, 235, 255) if ball_found else (255, 220, 0)
    cv2.rectangle(img, (16, 14), (218, 42), (12, 15, 22), -1)
    cv2.rectangle(img, (16, 14), (218, 42), (0, 229, 255) if not is_replay else (0, 200, 255), 1)
    cv2.circle(img, (30, 28), 5, dot_col, -1, cv2.LINE_AA)
    cv2.putText(img, status_txt, (42, 33), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (240, 248, 255), 1, cv2.LINE_AA)

    if is_replay:
        # Broadcast Replay Pill at top-right
        cv2.rectangle(img, (w - 245, 14), (w - 16, 44), (18, 24, 38), -1)
        cv2.rectangle(img, (w - 245, 14), (w - 16, 44), (0, 230, 255), 2)
        cv2.putText(img, replay_label, (w - 232, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.50, (0, 230, 255), 2, cv2.LINE_AA)

    if is_goal_moment:
        draw_goal_celebration(img, frame_idx, w, h)


def process_sports_clip(args):
    from ultralytics import YOLO

    cap = cv2.VideoCapture(args.input)
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video: {args.input}")

    src_fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total_src_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    src_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 1280)
    src_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 720)
    src_dur = total_src_frames / src_fps if src_fps > 0 else 0

    start_sec = max(0.0, float(args.start))
    end_sec = min(src_dur, float(args.end)) if (args.end and float(args.end) > start_sec) else src_dur
    if end_sec <= start_sec + 0.5:
        end_sec = min(src_dur, start_sec + 32.0)

    start_f = int(round(start_sec * src_fps))
    end_f = min(total_src_frames, int(round(end_sec * src_fps)))

    cap.set(cv2.CAP_PROP_POS_FRAMES, start_f)
    frames = []
    idx = start_f
    while idx < end_f:
        ok, frame = cap.read()
        if not ok:
            break
        frames.append(frame)
        idx += 1
    cap.release()

    if len(frames) == 0:
        raise RuntimeError("No frames decoded for the specified segment")

    n = len(frames)
    default_model_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")
    os.makedirs(default_model_dir, exist_ok=True)
    model_path = args.model or os.path.join(default_model_dir, "yolov8n.pt")
    model = YOLO(model_path)

    stride = max(1, int(args.track_stride))
    raw_balls = [None] * n
    raw_players = [[] for _ in range(n)]

    # Run YOLO on strided frames cleanly on CPU (COCO classes: 0 = person, 32 = sports ball)
    imgsz = 768 if src_w >= 960 else 640
    for i in range(0, n, stride):
        results = model.predict(
            frames[i],
            classes=[0, 32],
            conf=0.18,
            iou=0.45,
            imgsz=imgsz,
            verbose=False,
        )
        best_ball = None
        best_ball_conf = 0.0
        plist = []
        if results and len(results) > 0 and results[0].boxes is not None:
            boxes = results[0].boxes
            cls_list = boxes.cls.cpu().numpy().tolist()
            conf_list = boxes.conf.cpu().numpy().tolist()
            xyxy_list = boxes.xyxy.cpu().numpy().tolist()
            for c, cf, box in zip(cls_list, conf_list, xyxy_list):
                c_int = int(c)
                if c_int == 32 and cf > best_ball_conf:
                    bw = box[2] - box[0]
                    bh = box[3] - box[1]
                    # Reject huge spurious non-ball boxes (>12% of screen width)
                    if bw <= src_w * 0.12 and bh <= src_h * 0.16:
                        best_ball_conf = cf
                        best_ball = (
                            (box[0] + box[2]) * 0.5,
                            (box[1] + box[3]) * 0.5,
                            max(bw, bh) * 0.5,
                        )
                elif c_int == 0 and cf >= 0.30:
                    plist.append((box[0], box[1], box[2], box[3]))

        raw_balls[i] = best_ball
        raw_players[i] = plist

    # Fill players across strided frames cleanly by carrying nearest stride detections
    last_plist = []
    for i in range(n):
        if i % stride == 0 and raw_players[i]:
            last_plist = raw_players[i]
        elif not raw_players[i]:
            raw_players[i] = last_plist

    filtered_balls = filter_ball_outliers(raw_balls, max_jump_px=src_w * 0.25)
    smoothed_balls = smooth_points(filtered_balls, window=max(5, stride * 2 + 1))

    # Determine goal moment & replay window
    has_goal = args.goal_time is not None and float(args.goal_time) >= 0
    goal_local_sec = None
    if has_goal:
        g_raw = float(args.goal_time)
        # Accept either source-relative or clip-relative timestamp cleanly
        goal_local_sec = g_raw - start_sec if g_raw >= start_sec and g_raw <= end_sec else g_raw
        goal_local_sec = max(2.0, min((n / src_fps) - 0.5, goal_local_sec))

    # Output frame dimensions: for 9:16 keep crisp vertical crop tracking the ball!
    is_vertical = args.aspect == "9:16"
    if is_vertical:
        crop_h = src_h - (src_h % 2)
        crop_w = int(round(crop_h * (9.0 / 16.0)))
        crop_w -= crop_w % 2
        if crop_w > src_w:
            crop_w = src_w - (src_w % 2)
        out_w, out_h = 1080, 1920
    else:
        crop_w, crop_h = src_w - (src_w % 2), src_h - (src_h % 2)
        out_w, out_h = crop_w, crop_h

    # Smooth camera X center for vertical tracking
    cam_xs = []
    last_cx = src_w * 0.5
    for i in range(n):
        b = smoothed_balls[i]
        if b is not None:
            last_cx = last_cx * 0.88 + b[0] * 0.12
        else:
            last_cx = last_cx * 0.96 + (src_w * 0.5) * 0.04
        cam_xs.append(last_cx)

    def render_frame_with_overlay(frame_idx, is_replay=False, replay_zoom=1.0):
        frame = frames[frame_idx].copy()
        b = smoothed_balls[frame_idx]
        nb = smoothed_balls[min(n - 1, frame_idx + 5)]
        t_sec = frame_idx / src_fps
        goal_badge = bool(has_goal and goal_local_sec is not None and abs(t_sec - goal_local_sec) <= 2.4)

        if b is not None:
            draw_trajectory_arrow(frame, smoothed_balls, frame_idx, b[2])
            draw_player_markers(frame, raw_players[frame_idx], b, nb, frame_idx)
            draw_ball_circle(frame, b[0], b[1], b[2], frame_idx)
        elif raw_players[frame_idx]:
            # Still mark center players gently if ball momentarily occluded
            pass

        if is_vertical:
            cx = cam_xs[frame_idx]
            x1 = int(round(max(0, min(src_w - crop_w, cx - crop_w * 0.5))))
            frame = frame[0:crop_h, x1:x1 + crop_w]
            frame = cv2.resize(frame, (out_w, out_h), interpolation=cv2.INTER_LINEAR)

        if is_replay and replay_zoom > 1.01:
            zh, zw = frame.shape[:2]
            nw = int(round(zw / replay_zoom))
            nh = int(round(zh / replay_zoom))
            zx1 = max(0, (zw - nw) // 2)
            zy1 = max(0, (zh - nh) // 2)
            if b is not None and not is_vertical:
                zx1 = max(0, min(zw - nw, int(round(b[0] - nw * 0.5))))
                zy1 = max(0, min(zh - nh, int(round(b[1] - nh * 0.5))))
            frame = cv2.resize(frame[zy1:zy1 + nh, zx1:zx1 + nw], (zw, zh), interpolation=cv2.INTER_LINEAR)

        draw_hud_badges(
            frame,
            t_sec,
            ball_found=(b is not None),
            is_goal_moment=(goal_badge or is_replay),
            is_replay=is_replay,
            frame_idx=frame_idx,
        )
        return frame

    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(args.output, fourcc, src_fps, (out_w, out_h))

    # Write Main Clip Frames
    for i in range(n):
        out_frame = render_frame_with_overlay(i, is_replay=False)
        writer.write(out_frame)

    replay_start_sec = 0.0
    replay_end_sec = 0.0
    replay_out_dur = 0.0

    # Append 0.50x Slow-Motion Goal Instant Replay when goal detected and replay enabled
    if has_goal and not args.no_replay and goal_local_sec is not None:
        r_start_sec = max(0.0, goal_local_sec - 2.6)
        r_end_sec = min(n / src_fps, goal_local_sec + 1.2)
        r_start_f = int(round(r_start_sec * src_fps))
        r_end_f = min(n, int(round(r_end_sec * src_fps)))

        if r_end_f > r_start_f + 10:
            replay_start_sec = start_sec + r_start_sec
            replay_end_sec = start_sec + r_end_sec
            # Brief 6-frame broadcast flash wipe into replay
            flash_base = render_frame_with_overlay(r_start_f, is_replay=True, replay_zoom=1.12)
            for fl in range(6):
                alpha = max(0.0, 0.75 - fl * 0.13)
                white = np.full_like(flash_base, 245)
                blended = cv2.addWeighted(white, alpha, flash_base, 1.0 - alpha, 0)
                writer.write(blended)

            # Duplicate each frame twice => exact 0.50x slow-motion replay
            written_replay_frames = 6
            for rf in range(r_start_f, r_end_f):
                r_frame = render_frame_with_overlay(rf, is_replay=True, replay_zoom=1.12)
                writer.write(r_frame)
                writer.write(r_frame)
                written_replay_frames += 2
            replay_out_dur = written_replay_frames / src_fps

    writer.release()

    detected_ball_frames = sum(1 for b in filtered_balls if b is not None)
    main_dur = n / src_fps
    summary = {
        "success": True,
        "output": args.output,
        "width": out_w,
        "height": out_h,
        "fps": round(src_fps, 2),
        "mainDuration": round(main_dur, 3),
        "replayDuration": round(replay_out_dur, 3),
        "totalDuration": round(main_dur + replay_out_dur, 3),
        "hasGoalReplay": replay_out_dur > 0,
        "replaySrcStart": round(replay_start_sec, 3),
        "replaySrcEnd": round(replay_end_sec, 3),
        "trackedBallRatio": round(detected_ball_frames / max(1, len(range(0, n, stride))), 3),
    }
    print("SPORTS_TRACK_RESULT=" + json.dumps(summary))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="YOLOv8 + OpenCV Sports Football Tracker & Slow-Mo Goal Replay")
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--start", type=float, default=0.0)
    parser.add_argument("--end", type=float, default=0.0)
    parser.add_argument("--aspect", default="16:9")
    parser.add_argument("--goal-time", type=float, default=None)
    parser.add_argument("--track-stride", type=int, default=3)
    parser.add_argument("--model", default="")
    parser.add_argument("--no-replay", action="store_true")
    args = parser.parse_args()
    process_sports_clip(args)

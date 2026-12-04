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
    """Draw a sleek, natural, semi-transparent broadcast ring around the football."""
    ix, iy = int(round(bx)), int(round(by))
    rad = max(14, int(round(r * 1.65)))
    pulse = int(round(2 * math.sin(frame_idx * 0.25)))
    outer_r = rad + 4 + pulse

    overlay = img.copy()
    cv2.circle(overlay, (ix, iy), outer_r, (0, 225, 255), 2, cv2.LINE_AA)
    cv2.circle(overlay, (ix, iy), rad, (255, 245, 210), 1, cv2.LINE_AA)
    cv2.addWeighted(overlay, 0.78, img, 0.22, 0, img)


def draw_trajectory_arrow(img, mapped_balls, idx, ball_r):
    """Draw soft fading breadcrumbs + natural lookahead trajectory arrow showing where the ball moves."""
    cur = mapped_balls[idx]
    if cur is None:
        return

    overlay = img.copy()
    trail_pts = []
    for k in range(max(0, idx - 12), idx + 1, 2):
        if mapped_balls[k] is not None:
            trail_pts.append((int(round(mapped_balls[k][0])), int(round(mapped_balls[k][1]))))
    for i in range(1, len(trail_pts)):
        alpha = i / float(len(trail_pts))
        col = (int(220 * alpha), int(235 * alpha), 255)
        cv2.line(overlay, trail_pts[i - 1], trail_pts[i], col, 2, cv2.LINE_AA)

    target = None
    for look in (8, 6, 4, 2):
        if idx + look < len(mapped_balls) and mapped_balls[idx + look] is not None:
            target = mapped_balls[idx + look]
            break

    if target is None and idx >= 3 and mapped_balls[idx - 3] is not None:
        prev = mapped_balls[idx - 3]
        target = (cur[0] + (cur[0] - prev[0]) * 2.0, cur[1] + (cur[1] - prev[1]) * 2.0, cur[2])

    if target is not None:
        dx = target[0] - cur[0]
        dy = target[1] - cur[1]
        dist = math.hypot(dx, dy)
        if dist >= 8.0:
            ux, uy = dx / dist, dy / dist
            arrow_len = max(32.0, min(95.0, dist * 1.25))
            start_offset = max(16.0, ball_r * 1.65 + 6)
            sx = int(round(cur[0] + ux * start_offset))
            sy = int(round(cur[1] + uy * start_offset))
            ex = int(round(cur[0] + ux * (start_offset + arrow_len)))
            ey = int(round(cur[1] + uy * (start_offset + arrow_len)))
            cv2.arrowedLine(overlay, (sx, sy), (ex, ey), (0, 230, 255), 2, cv2.LINE_AA, tipLength=0.30)

    cv2.addWeighted(overlay, 0.72, img, 0.28, 0, img)


def draw_player_markers(img, players, ball, next_ball, frame_idx):
    """Highlight ball-carrier cleanly with a natural ground spotlight ring + subtle overhead pointer (no blocky text)."""
    if not players or ball is None:
        return

    bx, by, br = ball
    scored = []
    for p in players:
        x1, y1, x2, y2 = p
        px = (x1 + x2) * 0.5
        pw = max(12.0, x2 - x1)
        ph = max(24.0, y2 - y1)
        foot_y = y2 - ph * 0.08
        body_y = (y1 + y2) * 0.55
        d = min(math.hypot(bx - px, by - foot_y), math.hypot(bx - px, by - body_y))
        scored.append((d, p, px, pw, ph, y1, y2))

    scored.sort(key=lambda t: t[0])
    active_dist, active_p, ax, aw, ah, ay1, ay2 = scored[0]

    if active_dist <= max(110.0, ah * 2.2):
        rx = max(16, int(round(aw * 0.58)))
        ry = max(6, int(round(aw * 0.20)))
        cy = int(round(ay2 - 2))
        cx = int(round(ax))

        overlay = img.copy()
        cv2.ellipse(overlay, (cx, cy), (rx, ry), 0, 0, 360, (0, 230, 255), -1, cv2.LINE_AA)
        cv2.addWeighted(overlay, 0.22, img, 0.78, 0, img)
        cv2.ellipse(img, (cx, cy), (rx + 1, ry + 1), 0, 0, 360, (0, 230, 255), 2, cv2.LINE_AA)

        # Clean minimal floating chevron above player (zero blocky ACTIVE text rectangle)
        bob = int(round(3 * math.sin(frame_idx * 0.24)))
        tip_y = max(18, int(round(ay1 - 8 + bob)))
        pts = np.array([[cx, tip_y], [cx - 7, tip_y - 9], [cx + 7, tip_y - 9]], np.int32)
        cv2.fillPoly(img, [pts], (0, 230, 255), cv2.LINE_AA)

    if next_ball is not None and len(scored) > 1:
        nx, ny, _ = next_ball
        vx, vy = nx - bx, ny - by
        if math.hypot(vx, vy) > 14:
            for d, p2, px2, pw2, ph2, p2y1, p2y2 in scored[1:4]:
                to_p_x, to_p_y = px2 - bx, (p2y2 - ph2 * 0.1) - by
                if vx * to_p_x + vy * to_p_y > 0 and d <= max(300.0, ah * 4.0):
                    rx2 = max(14, int(round(pw2 * 0.50)))
                    ry2 = max(5, int(round(pw2 * 0.18)))
                    cv2.ellipse(img, (int(round(px2)), int(round(p2y2 - 2))), (rx2, ry2), 0, 0, 360, (255, 235, 160), 1, cv2.LINE_AA)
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


def draw_goal_celebration(img, frame_idx, w, h, stage_top=0, stage_bottom=None):
    """Render bold, unmistakable GOAL celebration with trophy, soccer ball, sparkles & confetti cleanly outside main pitch."""
    if stage_bottom is None:
        stage_bottom = h
    palette = [
        (0, 225, 255),   # Gold
        (255, 229, 0),   # Cyan
        (120, 255, 110), # Emerald
        (255, 255, 255), # White
    ]
    # Animated confetti & sparkle stars in upper & lower backdrop margins so field view stays unobstructed
    top_band_h = max(120, stage_top - 20)
    for k in range(18):
        col = palette[k % len(palette)]
        px = int(((k * 167 + frame_idx * (4 + (k % 3))) % max(80, w - 60)) + 30)
        py = int(((k * 59 + frame_idx * (5 + (k % 3))) % top_band_h) + 28) if k % 2 == 0 else int(h - 40 - ((k * 47 + frame_idx * 4) % max(90, h - stage_bottom + 80)))
        py = max(22, min(h - 22, py))
        if k % 3 == 0:
            draw_sparkle_star(img, px, py, 8 + int(4 * abs(math.sin(frame_idx * 0.25 + k))), col)
        else:
            ang = frame_idx * 0.2 + k
            dx = int(round(10 * math.cos(ang)))
            dy = int(round(6 * math.sin(ang)))
            cv2.line(img, (px - dx, py - dy), (px + dx, py + dy), col, 3, cv2.LINE_AA)

    # Prominent celebratory GOAL!! banner floating cleanly above the action frame
    bounce = int(round(5 * math.sin(frame_idx * 0.35)))
    bw = min(w - 80, 440)
    bx = (w - bw) // 2
    by = max(110, stage_top - 96) + bounce
    bh = 68

    overlay = img.copy()
    cv2.rectangle(overlay, (bx, by), (bx + bw, by + bh), (10, 18, 28), -1)
    cv2.addWeighted(overlay, 0.85, img, 0.15, 0, img)
    cv2.rectangle(img, (bx, by), (bx + bw, by + bh), (0, 225, 255), 3)

    draw_vector_ball_icon(img, bx + 42, by + bh // 2, rad=18, frame_idx=frame_idx)
    draw_vector_trophy(img, bx + bw - 42, by + bh // 2, scale=1.45)

    cv2.putText(img, "GOOOAAAL!!", (bx + 92, by + 44), cv2.FONT_HERSHEY_SIMPLEX, 1.15, (0, 0, 0), 5, cv2.LINE_AA)
    cv2.putText(img, "GOOOAAAL!!", (bx + 92, by + 44), cv2.FONT_HERSHEY_SIMPLEX, 1.15, (0, 230, 255), 2, cv2.LINE_AA)


def draw_hud_badges(img, t_sec, ball_found, is_goal_moment, is_replay, frame_idx=0, stage_top=0, stage_bottom=None, replay_label="REPLAY 0.5x"):
    """Minimal clean broadcast badges (no heavy dark telemetry clutter) + unmistakable GOAL celebration."""
    h, w = img.shape[:2]
    if stage_bottom is None:
        stage_bottom = h

    if is_replay:
        # Sleek translucent Replay pill right above bottom corner of action frame
        rx1, ry1 = w - 210, max(24, stage_top + 14)
        overlay = img.copy()
        cv2.rectangle(overlay, (rx1, ry1), (w - 22, ry1 + 36), (12, 18, 28), -1)
        cv2.addWeighted(overlay, 0.78, img, 0.22, 0, img)
        cv2.rectangle(img, (rx1, ry1), (w - 22, ry1 + 36), (0, 225, 255), 2)
        cv2.putText(img, replay_label, (rx1 + 16, ry1 + 25), cv2.FONT_HERSHEY_SIMPLEX, 0.58, (0, 230, 255), 2, cv2.LINE_AA)

    if is_goal_moment:
        draw_goal_celebration(img, frame_idx, w, h, stage_top=stage_top, stage_bottom=stage_bottom)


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
    # Output frame dimensions: for 9:16 use wide ball-centered pitch window (no excessive zoom) + blurred backdrop!
    is_vertical = args.aspect == "9:16"
    if is_vertical:
        out_w, out_h = 1080, 1920
        crop_h = src_h - (src_h % 2)
        if (src_w / float(max(1, src_h))) > 0.85:
            # Show ~90% of height as horizontal aspect width (~972x1080 on 1080p) so pitch, players & goalposts stay visible!
            crop_w = min(src_w - (src_w % 2), int(round(crop_h * 0.90)))
            crop_w -= crop_w % 2
            stage_w = out_w
            stage_h = int(round(out_w * (crop_h / float(max(1, crop_w)))))
            stage_h = min(out_h, stage_h - (stage_h % 2))
        else:
            crop_w = min(src_w - (src_w % 2), int(round(crop_h * (9.0 / 16.0))))
            crop_w -= crop_w % 2
            stage_w, stage_h = out_w, out_h
        stage_top = (out_h - stage_h) // 2
        stage_bottom = stage_top + stage_h
    else:
        crop_w, crop_h = src_w - (src_w % 2), src_h - (src_h % 2)
        out_w, out_h = crop_w, crop_h
        stage_w, stage_h = out_w, out_h
        stage_top, stage_bottom = 0, out_h

    # Responsive lookahead ball-tracking camera X center (follows fast passes & shots across the pitch)
    cam_xs = []
    last_cx = src_w * 0.5
    for i in range(n):
        look_b = None
        for off in (4, 2, 0):
            if i + off < n and smoothed_balls[i + off] is not None:
                look_b = smoothed_balls[i + off]
                break
        if look_b is not None:
            dist = abs(look_b[0] - last_cx)
            alpha = 0.28 if dist > src_w * 0.14 else 0.16
            last_cx = last_cx * (1.0 - alpha) + look_b[0] * alpha
        else:
            last_cx = last_cx * 0.97 + (src_w * 0.5) * 0.03
        cam_xs.append(last_cx)

    def render_frame_with_overlay(frame_idx, is_replay=False, replay_zoom=1.0):
        src_frame = frames[frame_idx]
        t_sec = frame_idx / src_fps
        goal_badge = bool(has_goal and goal_local_sec is not None and -0.4 <= (t_sec - goal_local_sec) <= 3.2)

        if is_vertical:
            cx = cam_xs[frame_idx]
            x1 = int(round(max(0, min(src_w - crop_w, cx - crop_w * 0.5))))
            cropped = src_frame[0:crop_h, x1:x1 + crop_w]
            fg = cv2.resize(cropped, (stage_w, stage_h), interpolation=cv2.INTER_LINEAR)

            if stage_h < out_h - 4:
                # Subtle dark blurred pitch backdrop so wide pitch stays unzoomed cleanly in 9:16
                bg_small = cv2.resize(src_frame, (180, 320), interpolation=cv2.INTER_AREA)
                bg_blur = cv2.GaussianBlur(bg_small, (25, 25), 0)
                canvas = cv2.resize(bg_blur, (out_w, out_h), interpolation=cv2.INTER_LINEAR)
                canvas = (canvas.astype(np.float32) * 0.32).astype(np.uint8)
                canvas[stage_top:stage_top + stage_h, 0:stage_w] = fg
            else:
                canvas = fg

            sx_scale = stage_w / float(max(1, crop_w))
            sy_scale = stage_h / float(max(1, crop_h))
            x_off = x1
            y_off = stage_top
        else:
            canvas = src_frame.copy()
            sx_scale, sy_scale = 1.0, 1.0
            x_off, y_off = 0, 0

        # Subtle replay focus (<= 4% zoom so goalposts never get cut!)
        if is_replay and replay_zoom > 1.01 and stage_h == out_h:
            zh, zw = canvas.shape[:2]
            nw = int(round(zw / replay_zoom))
            nh = int(round(zh / replay_zoom))
            zx1 = max(0, (zw - nw) // 2)
            zy1 = max(0, (zh - nh) // 2)
            canvas = cv2.resize(canvas[zy1:zy1 + nh, zx1:zx1 + nw], (zw, zh), interpolation=cv2.INTER_LINEAR)

        # Map ball & player coordinates cleanly into final crisp 1080x1920 canvas BEFORE drawing icons!
        def map_ball(pt):
            if pt is None:
                return None
            mx = (pt[0] - x_off) * sx_scale
            my = pt[1] * sy_scale + y_off
            if mx < -30 or mx > out_w + 30:
                return None
            return (mx, my, max(8.0, pt[2] * sx_scale))

        b_mapped = map_ball(smoothed_balls[frame_idx])
        nb_mapped = map_ball(smoothed_balls[min(n - 1, frame_idx + 5)])

        if b_mapped is not None:
            mapped_trail = [None] * n
            for k in range(max(0, frame_idx - 12), min(n, frame_idx + 10)):
                mapped_trail[k] = map_ball(smoothed_balls[k])

            mapped_players = []
            for p in raw_players[frame_idx]:
                px1 = (p[0] - x_off) * sx_scale
                px2 = (p[2] - x_off) * sx_scale
                if px2 >= 0 and px1 <= out_w:
                    mapped_players.append((px1, p[1] * sy_scale + y_off, px2, p[3] * sy_scale + y_off))

            draw_trajectory_arrow(canvas, mapped_trail, frame_idx, b_mapped[2])
            draw_player_markers(canvas, mapped_players, b_mapped, nb_mapped, frame_idx)
            draw_ball_circle(canvas, b_mapped[0], b_mapped[1], b_mapped[2], frame_idx)

        draw_hud_badges(
            canvas,
            t_sec,
            ball_found=(b_mapped is not None),
            is_goal_moment=(goal_badge or is_replay),
            is_replay=is_replay,
            frame_idx=frame_idx,
            stage_top=stage_top,
            stage_bottom=stage_bottom,
        )
        return canvas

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
            flash_base = render_frame_with_overlay(r_start_f, is_replay=True, replay_zoom=1.03)
            for fl in range(6):
                alpha = max(0.0, 0.75 - fl * 0.13)
                white = np.full_like(flash_base, 245)
                blended = cv2.addWeighted(white, alpha, flash_base, 1.0 - alpha, 0)
                writer.write(blended)

            # Duplicate each frame twice => exact 0.50x slow-motion replay
            written_replay_frames = 6
            for rf in range(r_start_f, r_end_f):
                r_frame = render_frame_with_overlay(rf, is_replay=True, replay_zoom=1.03)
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

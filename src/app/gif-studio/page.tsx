'use client';

import React from 'react';
import CapCutTopNav from '@/components/CapCutTopNav';
import GifStudio from '@/components/GifStudio';

export default function GifStudioPage() {
  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#0d0e12]">
      <CapCutTopNav
        projectTitle="Image to Animated GIF Studio"
        hasVideo={false}
        onExport={() => {}}
        setEditMode={() => {}}
        setAspectRatio={() => {}}
        setVideoType={() => {}}
        onOpenFolder={() => {}}
      />
      <div className="flex-1 overflow-hidden">
        <GifStudio />
      </div>
    </div>
  );
}

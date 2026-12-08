'use client';

import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import {
  SLIDE_FONTS,
  SLIDE_H,
  SLIDE_SUBTITLE_BOX,
  SLIDE_TITLE_BOX,
  SLIDE_W,
  type SlideBlock,
  type SlideSlot,
} from '@/lib/slides';

function fontFamily(id: string) {
  return SLIDE_FONTS.find((font) => font.id === id)?.family ?? 'inherit';
}

function SlotPrompt({
  box,
  label,
  fontSize,
  fontWeight = 400,
  color,
  onCommit,
}: {
  box: { x: number; y: number; w: number; h: number };
  label: string;
  fontSize: number;
  fontWeight?: number;
  color: string;
  onCommit: (text: string) => void;
}) {
  return (
    <textarea
      aria-label={label}
      placeholder={label}
      defaultValue=""
      className="absolute resize-none border border-[#dadce0] bg-transparent px-4 text-center outline-none placeholder:text-inherit"
      style={{
        left: box.x,
        top: box.y,
        width: box.w,
        height: box.h,
        fontSize,
        fontWeight,
        color,
        backgroundColor: 'transparent',
        colorScheme: 'light',
        lineHeight: 1.2,
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onChange={(event) => {
        const text = event.target.value;
        if (text.trim()) onCommit(text);
      }}
    />
  );
}

function BlockView({
  block,
  editing,
  onText,
  onMenu,
}: {
  block: SlideBlock;
  editing?: boolean;
  onText?: (text: string) => void;
  onMenu?: (event: { clientX: number; clientY: number }) => void;
}) {
  if (block.type === 'image' && block.src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={block.src}
        alt=""
        className={`h-full w-full ${block.w >= 900 && block.h >= 500 ? 'object-cover' : 'object-contain'}`}
        draggable={false}
      />
    );
  }
  if (block.type === 'shape') {
    if (block.shape === 'line') {
      return (
        <div className="relative h-full w-full">
          <div
            className="absolute top-1/2 right-3 left-0 -translate-y-1/2 border-t-[3px]"
            style={{ borderColor: block.stroke || '#44403c' }}
          />
          {block.arrow ? (
            <div
              className="absolute top-1/2 right-0 -translate-y-1/2 border-y-[7px] border-l-[12px] border-y-transparent"
              style={{ borderLeftColor: block.stroke || '#44403c' }}
            />
          ) : null}
        </div>
      );
    }
    return (
      <div
        className="h-full w-full border"
        style={{
          background: block.fill,
          borderColor: block.stroke,
          borderRadius: block.shape === 'ellipse' ? 9999 : block.shape === 'round' ? block.radius : 0,
        }}
      />
    );
  }
  return (
    <EditableText block={block} editing={Boolean(editing)} onText={onText} onMenu={onMenu} />
  );
}

function EditableText({
  block,
  editing,
  onText,
  onMenu,
}: {
  block: SlideBlock;
  editing: boolean;
  onText?: (text: string) => void;
  onMenu?: (event: { clientX: number; clientY: number }) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!editing || !node) return;
    node.focus();
    if (node.value === 'Click to add title' || node.value === 'Click to add subtitle') node.select();
  }, [editing, block.id]);

  if (!editing) {
    return (
      <div
        className="grid h-full w-full place-items-center overflow-hidden whitespace-pre-wrap"
        style={{
          fontFamily: fontFamily(block.fontFamily),
          fontSize: block.fontSize,
          fontWeight: block.fontWeight,
          color: block.color,
          textAlign: block.align,
          lineHeight: 1.2,
        }}
      >
        {block.text}
      </div>
    );
  }

  return (
    <textarea
      ref={ref}
      value={block.text}
      aria-label={block.slot === 'subtitle' ? 'Subtitle' : block.slot === 'title' ? 'Title' : 'Text'}
      className="h-full w-full resize-none overflow-hidden border-0 bg-transparent p-0 outline-none"
      style={{
        fontFamily: fontFamily(block.fontFamily),
        fontSize: block.fontSize,
        fontWeight: block.fontWeight,
        color: block.color,
        textAlign: block.align,
        backgroundColor: 'transparent',
        colorScheme: 'light',
        lineHeight: 1.2,
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onMenu?.(event);
      }}
      onChange={(event) => onText?.(event.target.value)}
    />
  );
}

export default function SlideStage({
  background,
  blocks,
  selectedId,
  onSelect,
  onMove,
  onResize,
  onDropImage,
  onText,
  onPlaceSlot,
  editingId,
  onEdit,
  onTextMenu,
  flush = false,
}: {
  background?: string | null;
  blocks: SlideBlock[];
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onMove?: (id: string, x: number, y: number) => void;
  onResize?: (id: string, w: number, h: number) => void;
  onDropImage?: (file: File, x: number, y: number) => void;
  onText?: (id: string, text: string) => void;
  onPlaceSlot?: (slot: SlideSlot, text: string) => void;
  editingId?: string | null;
  onEdit?: (id: string) => void;
  onTextMenu?: (id: string, x: number, y: number) => void;
  flush?: boolean;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const drag = useRef<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    originW: number;
    originH: number;
  } | null>(null);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const measure = () => setScale(frame.clientWidth / SLIDE_W);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const moveDrag = (event: PointerEvent, id: string) => {
    const active = drag.current;
    if (!active || active.id !== id || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    if (Math.abs(event.clientX - active.startX) + Math.abs(event.clientY - active.startY) < 4) return;
    const dx = ((event.clientX - active.startX) / rect.width) * SLIDE_W;
    const dy = ((event.clientY - active.startY) / rect.height) * SLIDE_H;
    if (active.mode === 'move' && onMove) {
      onMove(active.id, Math.round(active.originX + dx), Math.round(active.originY + dy));
    }
    if (active.mode === 'resize' && onResize) {
      onResize(active.id, Math.max(24, Math.round(active.originW + dx)), Math.max(16, Math.round(active.originH + dy)));
    }
  };

  const point = (clientX: number, clientY: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return { x: 0, y: 0 };
    return {
      x: ((clientX - rect.left) / rect.width) * SLIDE_W,
      y: ((clientY - rect.top) / rect.height) * SLIDE_H,
    };
  };

  return (
    <div
      ref={frameRef}
      className={`relative w-full overflow-hidden ${flush ? '' : 'rounded-lg border border-border shadow-sm'}`}
      style={{ aspectRatio: '16 / 9', background: background || '#f7f4ef', colorScheme: 'light' }}
      onPointerDown={() => onSelect?.(null)}
      onDragOver={(event) => {
        if (onDropImage) event.preventDefault();
      }}
      onDrop={(event) => {
        if (!onDropImage) return;
        event.preventDefault();
        const file = event.dataTransfer.files?.[0];
        if (!file || !file.type.startsWith('image/')) return;
        const where = point(event.clientX, event.clientY);
        onDropImage(file, where.x, where.y);
      }}
    >
      <div
        className="absolute top-0 left-0"
        style={{ width: SLIDE_W, height: SLIDE_H, transform: `scale(${scale})`, transformOrigin: 'top left' }}
      >
        {onPlaceSlot && !blocks.some((block) => block.type === 'text' && block.text.trim()) ? (
          <>
            <SlotPrompt
              box={SLIDE_TITLE_BOX}
              label="Click to add title"
              fontSize={48}
              fontWeight={600}
              color="#202124"
              onCommit={(text) => onPlaceSlot('title', text)}
            />
            <SlotPrompt
              box={SLIDE_SUBTITLE_BOX}
              label="Click to add subtitle"
              fontSize={25}
              color="#80868b"
              onCommit={(text) => onPlaceSlot('subtitle', text)}
            />
          </>
        ) : null}
        {blocks.map((block) => {
          const selected = block.id === selectedId;
          const editing = block.type === 'text' && block.id === editingId;
          const openMenu = (event: { clientX: number; clientY: number }) => {
            if (block.type !== 'text' || !onTextMenu) return;
            onSelect?.(block.id);
            onTextMenu(block.id, event.clientX, event.clientY);
          };
          return (
            <div
              key={block.id}
              className={`absolute ${editing ? 'cursor-text' : `select-none ${onSelect ? 'cursor-grab' : ''}`}`}
              style={{ left: block.x, top: block.y, width: block.w, height: block.h }}
              onPointerDown={(event) => {
                if (!onSelect || !onMove) return;
                if (event.button !== 0) {
                  event.stopPropagation();
                  return;
                }
                if (editing) {
                  event.stopPropagation();
                  return;
                }
                event.stopPropagation();
                onSelect(block.id);
                event.currentTarget.setPointerCapture(event.pointerId);
                drag.current = {
                  id: block.id,
                  mode: 'move',
                  startX: event.clientX,
                  startY: event.clientY,
                  originX: block.x,
                  originY: block.y,
                  originW: block.w,
                  originH: block.h,
                };
              }}
              onDoubleClick={(event) => {
                if (block.type !== 'text' || !onEdit) return;
                event.stopPropagation();
                onSelect?.(block.id);
                onEdit(block.id);
              }}
              onContextMenu={(event) => {
                if (block.type !== 'text' || !onTextMenu) return;
                event.preventDefault();
                event.stopPropagation();
                openMenu(event);
              }}
              onPointerMove={(event) => moveDrag(event, block.id)}
              onPointerUp={(event) => {
                const active = drag.current;
                drag.current = null;
                if (event.button !== 0 || !active || active.id !== block.id || active.mode !== 'move') return;
                if (block.type !== 'text' || !onEdit) return;
                if (Math.abs(event.clientX - active.startX) + Math.abs(event.clientY - active.startY) >= 4) return;
                onEdit(block.id);
              }}
            >
              <BlockView
                block={block}
                editing={editing}
                onText={onText ? (text) => onText(block.id, text) : undefined}
                onMenu={block.type === 'text' ? openMenu : undefined}
              />
              {selected && onResize ? (
                <>
                  <div className="pointer-events-none absolute inset-0 ring-2 ring-emerald-700" />
                  <button
                    type="button"
                    aria-label="Resize"
                    className="absolute right-0 bottom-0 size-3 translate-x-1/2 translate-y-1/2 cursor-se-resize rounded-sm bg-emerald-700"
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      event.currentTarget.setPointerCapture(event.pointerId);
                      drag.current = {
                        id: block.id,
                        mode: 'resize',
                        startX: event.clientX,
                        startY: event.clientY,
                        originX: block.x,
                        originY: block.y,
                        originW: block.w,
                        originH: block.h,
                      };
                    }}
                    onPointerMove={(event) => moveDrag(event, block.id)}
                    onPointerUp={() => {
                      drag.current = null;
                    }}
                  />
                </>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

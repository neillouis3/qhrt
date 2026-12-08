'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { GuideStep } from '@/lib/modules';
import {
  SLIDE_FONTS,
  SLIDE_H,
  SLIDE_SUBTITLE_BOX,
  SLIDE_TITLE_BOX,
  SLIDE_W,
  blocksFromLegacy,
  imageBlock,
  newBlockId,
  shapeBlock,
  textBlock,
  type SlideBlock,
} from '@/lib/slides';
import SlideStage from '@/components/slides/SlideStage';
import { Button, ColorArea, ColorField, ColorPicker, ColorSlider, ColorSwatch } from '@heroui/react';
import { TextBoxContextMenu, type TextBoxMenuAction } from '@/components/slides/TextBoxContextMenu';
import { HugeiconsIcon } from '@hugeicons/react';
import type { IconSvgElement } from '@hugeicons/react';
import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowRight02Icon,
  CircleIcon,
  Copy01Icon,
  Delete02Icon,
  GridViewIcon,
  Image01Icon,
  PaintBoardIcon,
  Square01Icon,
  TextAlignCenterIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
  TextIcon,
} from '@hugeicons/core-free-icons';
import { smallButtonClass } from '../assessments/fields';

function hexFrom(color: string | { toString: (format: 'hex') => string }) {
  const hex = typeof color === 'string' ? color : color.toString('hex');
  return hex.slice(0, 7);
}

function SlideColor({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <ColorPicker value={value} onChange={(color) => onChange(hexFrom(color))}>
      <ColorPicker.Trigger
        aria-label={label}
        className="grid size-8 place-items-center rounded-full bg-transparent p-0 shadow-none hover:bg-[#f1f3f4] dark:hover:bg-white/10"
      >
        <ColorSwatch className="size-4 rounded-full ring-1 ring-foreground/15" />
      </ColorPicker.Trigger>
      <ColorPicker.Popover className="flex w-56 flex-col gap-3 p-3">
        <ColorArea aria-label={label} colorSpace="hsb" xChannel="saturation" yChannel="brightness">
          <ColorArea.Thumb />
        </ColorArea>
        <ColorSlider channel="hue" colorSpace="hsb" aria-label={`${label} hue`}>
          <ColorSlider.Track>
            <ColorSlider.Thumb />
          </ColorSlider.Track>
        </ColorSlider>
        <ColorField aria-label={`${label} hex`}>
          <ColorField.Group>
            <ColorField.Prefix>
              <ColorSwatch size="xs" />
            </ColorField.Prefix>
            <ColorField.Input />
          </ColorField.Group>
        </ColorField>
      </ColorPicker.Popover>
    </ColorPicker>
  );
}

function designedStep(index: number): GuideStep {
  return {
    key: `slide_${index}`,
    title: `Slide ${index}`,
    paragraphs: [],
    points: [],
    section: 'Presentation',
    voiceover: '',
    domain: null,
    background: '#ffffff',
    blocks: [],
  };
}

async function compressImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const max = 960;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not read that picture.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  let quality = 0.72;
  let url = canvas.toDataURL(mime, quality);
  while (url.length > 350000 && quality > 0.4 && mime === 'image/jpeg') {
    quality -= 0.12;
    url = canvas.toDataURL(mime, quality);
  }
  if (url.length > 500000) throw new Error('That picture is too large. Use a smaller one.');
  return url;
}

export function PresentationEditor({
  steps,
  title,
  description,
  saving,
  onChange,
  onDetails,
  onCancel,
  onSave,
  onError,
  footer,
}: {
  steps: GuideStep[];
  title: string;
  description: string;
  saving: boolean;
  onChange: (steps: GuideStep[]) => void;
  onDetails: (patch: { title?: string; description?: string }) => void;
  onCancel: () => void;
  onSave: () => void;
  onError: (message: string) => void;
  /** Replaces the Cancel and Save buttons under the details panel. */
  footer?: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [textMenu, setTextMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [clip, setClip] = useState<SlideBlock | null>(null);
  const [full, setFull] = useState(false);
  const [backgroundOpen, setBackgroundOpen] = useState(false);
  const [fontOpen, setFontOpen] = useState(false);
  const slideDrag = useRef<{ index: number; moved: boolean } | null>(null);
  const placedSlot = useRef<{ title: boolean; subtitle: boolean }>({ title: false, subtitle: false });
  const rootRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const slide = steps[index] ?? steps[0];
  const blocks = slide?.blocks ?? [];
  const selected = blocks.find((block) => block.id === selectedId) ?? null;
  const designed = blocks.length > 0;
  placedSlot.current = {
    title: blocks.some((block) => block.slot === 'title'),
    subtitle: blocks.some((block) => block.slot === 'subtitle'),
  };

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('qhrt-presentation-builder', { detail: true }));
    return () => {
      window.dispatchEvent(new CustomEvent('qhrt-presentation-builder', { detail: false }));
    };
  }, []);

  useEffect(() => {
    setEditingId(null);
    setTextMenu(null);
  }, [index]);

  useEffect(() => {
    if (!fontOpen) return;
    const close = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-font-menu]')) return;
      setFontOpen(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [fontOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!selectedId) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        removeBlock(selectedId);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c') {
        event.preventDefault();
        copyBlock(selectedId);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'x') {
        event.preventDefault();
        cutBlock(selectedId);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'v') {
        event.preventDefault();
        pasteBlock(event.shiftKey);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // removeBlock closes over the current slide; rebinding on selection is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, index, steps, clip]);

  useEffect(() => {
    const onChange = () => {
      if (document.fullscreenElement == null) setFull(false);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (!full) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.fullscreenElement) return;
      setFull(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [full]);

  const exitFull = async () => {
    setFull(false);
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // The overlay closes either way.
      }
    }
  };

  if (!slide) return null;

  const update = (next: GuideStep) => {
    const copy = steps.slice();
    copy[index] = next;
    onChange(copy);
  };

  const updateBlock = (id: string, patch: Partial<SlideBlock>) => {
    update({
      ...slide,
      blocks: blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)),
    });
  };

  const addBlock = (block: SlideBlock) => {
    update({ ...slide, background: slide.background || '#ffffff', blocks: [...blocks, block] });
    setSelectedId(block.id);
    setEditingId(block.type === 'text' ? block.id : null);
  };

  const removeBlock = (id: string) => {
    update({ ...slide, blocks: blocks.filter((block) => block.id !== id) });
    setSelectedId(null);
    setEditingId((current) => (current === id ? null : current));
    setTextMenu(null);
  };

  const shiftBlock = (id: string, direction: -1 | 1) => {
    const from = blocks.findIndex((block) => block.id === id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= blocks.length) return;
    const copy = blocks.slice();
    const [item] = copy.splice(from, 1);
    if (!item) return;
    copy.splice(to, 0, item);
    update({ ...slide, blocks: copy });
  };

  const orderBlock = (id: string, where: 'front' | 'forward' | 'backward' | 'back') => {
    const from = blocks.findIndex((block) => block.id === id);
    if (from < 0) return;
    const copy = blocks.slice();
    const [item] = copy.splice(from, 1);
    if (!item) return;
    if (where === 'front') copy.push(item);
    else if (where === 'back') copy.unshift(item);
    else if (where === 'forward') copy.splice(Math.min(from + 1, copy.length), 0, item);
    else copy.splice(Math.max(from - 1, 0), 0, item);
    update({ ...slide, blocks: copy });
  };

  const copyBlock = (id: string) => {
    const block = blocks.find((item) => item.id === id);
    if (!block) return;
    setClip(structuredClone(block));
    if (block.text) void navigator.clipboard.writeText(block.text).catch(() => undefined);
  };

  const cutBlock = (id: string) => {
    copyBlock(id);
    removeBlock(id);
  };

  const pasteBlock = (plain = false) => {
    if (!clip) return;
    if (plain) {
      addBlock(
        textBlock({
          text: clip.text,
          x: Math.min(clip.x + 24, SLIDE_W - 240),
          y: Math.min(clip.y + 24, SLIDE_H - 72),
          w: clip.w,
          h: clip.h,
        }),
      );
      return;
    }
    addBlock({
      ...structuredClone(clip),
      id: newBlockId(),
      x: Math.min(clip.x + 24, SLIDE_W - clip.w),
      y: Math.min(clip.y + 24, SLIDE_H - clip.h),
      slot: undefined,
    });
  };

  const runTextMenu = (action: TextBoxMenuAction) => {
    const id = textMenu?.id ?? selectedId;
    if (!id) return;
    const block = blocks.find((item) => item.id === id);
    if (action === 'cut') cutBlock(id);
    else if (action === 'copy') copyBlock(id);
    else if (action === 'paste') pasteBlock(false);
    else if (action === 'pastePlain') pasteBlock(true);
    else if (action === 'delete') removeBlock(id);
    else if (action === 'edit') {
      setSelectedId(id);
      setEditingId(id);
    } else if (action === 'front') orderBlock(id, 'front');
    else if (action === 'forward') orderBlock(id, 'forward');
    else if (action === 'backward') orderBlock(id, 'backward');
    else if (action === 'back') orderBlock(id, 'back');
    else if (action === 'centerX' && block) updateBlock(id, { x: Math.round((SLIDE_W - block.w) / 2) });
    else if (action === 'centerY' && block) updateBlock(id, { y: Math.round((SLIDE_H - block.h) / 2) });
  };

  const selectBlock = (id: string | null) => {
    setSelectedId(id);
    setEditingId((current) => (current && current === id ? current : null));
    setTextMenu(null);
  };

  const placeImage = async (file: File, x: number, y: number) => {
    try {
      const src = await compressImage(file);
      addBlock(imageBlock({ src, x: Math.max(0, x - 160), y: Math.max(0, y - 110) }));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not add that picture.');
    }
  };

  const pageSwatches = ['#ffffff', '#f6f1e4', '#f7f4ef', '#e7f0ea', '#1c1917'];

  const moveSlide = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || to >= steps.length) return;
    const copy = steps.slice();
    const [item] = copy.splice(from, 1);
    if (!item) return;
    copy.splice(to, 0, item);
    onChange(copy);
    setIndex(to);
  };

  const placePreset = (preset: 'title' | 'subtitle', text: string) => {
    const trimmed = text.trim();
    if (!trimmed || placedSlot.current[preset]) return;
    placedSlot.current[preset] = true;
    const legacy = slide.paragraphs.some((line) => line.trim()) || slide.points.some((line) => line.trim());
    if (!designed && legacy) {
      update({
        ...slide,
        background: slide.background || '#ffffff',
        blocks: blocksFromLegacy(slide.title, slide.paragraphs, slide.points),
      });
      return;
    }
    if (preset === 'title') {
      addBlock(
        textBlock({
          slot: 'title',
          text: trimmed,
          ...SLIDE_TITLE_BOX,
          fontSize: 48,
          fontWeight: 600,
          align: 'center',
          color: '#202124',
        }),
      );
      return;
    }
    addBlock(
      textBlock({
        slot: 'subtitle',
        text: trimmed,
        ...SLIDE_SUBTITLE_BOX,
        fontSize: 25,
        color: '#80868b',
        align: 'center',
      }),
    );
  };

  const addCards = () => {
    const row = [0, 1, 2].flatMap((column) => {
      const x = 56 + column * 300;
      return [
        shapeBlock({ shape: 'round', x, y: 180, w: 270, h: 250, fill: '#ffffff', stroke: '#e7e5e4' }),
        textBlock({ text: `Card ${column + 1}`, x: x + 16, y: 200, w: 238, h: 48, fontSize: 22, fontWeight: 600 }),
      ];
    });
    update({ ...slide, background: slide.background || '#ffffff', blocks: [...blocks, ...row] });
  };

  const tools: { label: string; icon: IconSvgElement; onClick: () => void }[] = [
    {
      label: 'Text',
      icon: TextIcon,
      onClick: () => addBlock(textBlock({ text: 'Text', x: 80, y: 80, w: 320, h: 72, fontSize: 32 })),
    },
    { label: 'Image', icon: Image01Icon, onClick: () => fileRef.current?.click() },
    { label: 'Card', icon: Square01Icon, onClick: () => addBlock(shapeBlock({ shape: 'round' })) },
    { label: 'Circle', icon: CircleIcon, onClick: () => addBlock(shapeBlock({ shape: 'ellipse', w: 140, h: 140 })) },
    {
      label: 'Arrow',
      icon: ArrowRight02Icon,
      onClick: () => addBlock(shapeBlock({ shape: 'line', w: 220, h: 28, arrow: true, stroke: '#44403c' })),
    },
    { label: 'Layout', icon: GridViewIcon, onClick: addCards },
  ];

  const hex = (value: string, fallback: string) => (/^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback);
  const currentFont =
    SLIDE_FONTS.find((font) => font.id === (selected?.type === 'text' ? selected.fontFamily : 'arial')) ??
    SLIDE_FONTS[0]!;

  return (
    <div
      ref={rootRef}
      className={
        full
          ? 'fixed inset-0 z-[80] flex h-screen w-screen flex-col bg-[#f0f2f4]'
          : 'relative flex min-h-0 min-w-0 flex-1 flex-col bg-[#f0f2f4] text-[#202124] dark:bg-[#141414] dark:text-[#e8eaed]'
      }
    >

      <div className={full ? 'contents' : 'flex min-h-0 min-w-0 flex-1'}>
      {full ? null : (
        <aside className="my-3 ml-3 mr-1 flex w-48 shrink-0 flex-col overflow-hidden rounded-2xl border border-black/10 bg-white dark:border-white/10 dark:bg-[#1c1c1c]">
          <div className="flex shrink-0 justify-end px-2 pt-2">
            <button
              type="button"
              aria-label="New slide"
              className="grid size-8 place-items-center rounded-full text-[#5f6368] dark:text-[#c4c7c5] hover:bg-[#f1f3f4] dark:hover:bg-white/10"
              onClick={() => {
                const next = [...steps, designedStep(steps.length + 1)];
                onChange(next);
                setIndex(next.length - 1);
                setSelectedId(null);
              }}
            >
              <HugeiconsIcon icon={Add01Icon} size={18} strokeWidth={1.75} />
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 pt-1 pb-4">
            {steps.map((item, itemIndex) => {
              const selectedSlide = itemIndex === index;
              const empty = (item.blocks ?? []).length === 0;
              return (
                <div key={item.key || itemIndex} className="flex items-start gap-2" data-slide-index={itemIndex}>
                  <span className={`w-4 pt-1 text-center text-xs ${selectedSlide ? 'text-[#1a73e8]' : 'text-[#5f6368] dark:text-[#c4c7c5]'}`}>
                    {itemIndex + 1}
                  </span>
                  <button
                    type="button"
                    aria-label={`Slide ${itemIndex + 1}`}
                    className={`min-w-0 flex-1 cursor-grab overflow-hidden rounded-lg bg-white text-left active:cursor-grabbing ${
                      selectedSlide ? 'ring-2 ring-[#1a73e8]' : 'ring-1 ring-[#dadce0] hover:ring-[#bdc1c6]'
                    }`}
                    onPointerDown={(event) => {
                      if (event.button !== 0) return;
                      event.currentTarget.setPointerCapture(event.pointerId);
                      slideDrag.current = { index: itemIndex, moved: false };
                    }}
                    onPointerMove={(event) => {
                      const drag = slideDrag.current;
                      if (!drag || drag.index !== itemIndex) return;
                      if (Math.abs(event.movementX) + Math.abs(event.movementY) > 4) drag.moved = true;
                      if (!drag.moved) return;
                      const hit = document.elementFromPoint(event.clientX, event.clientY);
                      const raw = hit?.closest('[data-slide-index]')?.getAttribute('data-slide-index');
                      const target = raw == null ? -1 : Number(raw);
                      if (!Number.isInteger(target) || target === drag.index) return;
                      moveSlide(drag.index, target);
                      drag.index = target;
                    }}
                    onPointerUp={() => {
                      const drag = slideDrag.current;
                      slideDrag.current = null;
                      if (!drag?.moved) {
                        setIndex(itemIndex);
                        setSelectedId(null);
                        setBackgroundOpen(false);
                      }
                    }}
                  >
                    <div className="pointer-events-none">
                      {empty ? (
                        <div className="flex aspect-video w-full flex-col items-start gap-1.5 bg-white px-3 pt-3">
                          <span className="h-1.5 w-3/5 rounded-full bg-[#e4e6ea]" />
                          <span className="h-1 w-2/5 rounded-full bg-[#eef0f3]" />
                        </div>
                      ) : (
                        <SlideStage flush background={item.background || '#ffffff'} blocks={item.blocks ?? []} />
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </aside>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {full ? null : (
        <div className="flex shrink-0 justify-start px-3 py-2">
          <div className="flex min-w-0 items-center gap-2 overflow-x-auto rounded-2xl border border-black/10 bg-white px-2 py-1.5 dark:border-white/10 dark:bg-[#1c1c1c]">
          <div className="flex items-center rounded-full bg-[#f1f3f4] dark:bg-white/10 p-0.5">
          <button
            type="button"
            aria-label="Duplicate slide"
            className="grid size-8 place-items-center rounded-full text-[#5f6368] dark:text-[#c4c7c5] hover:bg-white dark:hover:bg-white/10"
            onClick={() => {
              const copy = structuredClone(slide);
              copy.key = `slide_${steps.length + 1}_${Date.now()}`;
              copy.blocks = (copy.blocks ?? []).map((block) => ({ ...block, id: `${block.id}_c${steps.length}` }));
              const next = steps.slice();
              next.splice(index + 1, 0, copy);
              onChange(next);
              setIndex(index + 1);
              setSelectedId(null);
            }}
          >
            <HugeiconsIcon icon={Copy01Icon} size={16} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label="Delete slide"
            className="grid size-8 place-items-center rounded-full text-[#5f6368] dark:text-[#c4c7c5] hover:bg-white dark:hover:bg-white/10 disabled:opacity-40"
            disabled={steps.length < 2}
            onClick={() => {
              const next = steps.filter((_, itemIndex) => itemIndex !== index);
              onChange(next);
              setIndex(Math.max(0, index - 1));
              setSelectedId(null);
            }}
          >
            <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={1.75} />
          </button>
          </div>
          <div className="flex items-center rounded-full bg-[#f1f3f4] dark:bg-white/10 p-0.5">
          {tools
            .filter((tool) => tool.label === 'Text' || tool.label === 'Image')
            .map((tool) => (
              <button
                key={tool.label}
                type="button"
                aria-label={tool.label}
                title={tool.label}
                className="grid size-8 place-items-center rounded-full text-[#5f6368] dark:text-[#c4c7c5] hover:bg-white dark:hover:bg-white/10"
                onClick={tool.onClick}
              >
                <HugeiconsIcon icon={tool.icon} size={18} strokeWidth={1.5} />
              </button>
            ))}
          </div>
          <div className="flex items-center rounded-full bg-[#f1f3f4] dark:bg-white/10 p-0.5">
          {tools
            .filter((tool) => tool.label === 'Card' || tool.label === 'Circle' || tool.label === 'Arrow')
            .map((tool) => (
              <button
                key={tool.label}
                type="button"
                aria-label={tool.label}
                title={tool.label}
                className="grid size-8 place-items-center rounded-full text-[#5f6368] dark:text-[#c4c7c5] hover:bg-white dark:hover:bg-white/10"
                onClick={tool.onClick}
              >
                <HugeiconsIcon icon={tool.icon} size={18} strokeWidth={1.5} />
              </button>
            ))}
          </div>
          <div className="flex items-center rounded-full bg-[#f1f3f4] dark:bg-white/10 p-0.5">
          {tools
            .filter((tool) => tool.label === 'Layout')
            .map((tool) => (
              <button
                key={tool.label}
                type="button"
                aria-label={tool.label}
                title={tool.label}
                className="grid size-8 place-items-center rounded-full text-[#5f6368] dark:text-[#c4c7c5] hover:bg-white dark:hover:bg-white/10"
                onClick={tool.onClick}
              >
                <HugeiconsIcon icon={tool.icon} size={18} strokeWidth={1.5} />
              </button>
            ))}
          <div className="relative">
            <button
              type="button"
              aria-label="Background"
              aria-pressed={backgroundOpen}
              title="Background"
              className={`grid size-8 place-items-center rounded-full text-[#5f6368] dark:text-[#c4c7c5] hover:bg-white dark:hover:bg-white/10 ${
                backgroundOpen ? 'bg-white text-[#202124] dark:text-[#f1f3f4]' : ''
              }`}
              onClick={() => {
                setFontOpen(false);
                setBackgroundOpen((open) => !open);
              }}
            >
              <HugeiconsIcon icon={PaintBoardIcon} size={18} strokeWidth={1.5} />
            </button>
            {backgroundOpen ? (
              <div className="absolute top-10 left-0 z-10 flex w-44 flex-col gap-3 rounded-2xl bg-white p-3 shadow-lg dark:bg-[#2a2a2a]">
                <p className="text-xs text-[#5f6368] dark:text-[#c4c7c5]">Background</p>
                <div className="flex flex-wrap gap-2">
                  {pageSwatches.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={swatch}
                      className={`size-7 rounded-full ${slide.background === swatch ? 'ring-2 ring-primary ring-offset-2' : 'ring-1 ring-black/10'}`}
                      style={{ background: swatch }}
                      onClick={() => update({ ...slide, background: swatch })}
                    />
                  ))}
                  <SlideColor
                    label="Custom background"
                    value={hex(slide.background || '', '#ffffff')}
                    onChange={(color) => update({ ...slide, background: color })}
                  />
                </div>
              </div>
            ) : null}
          </div>
          </div>
          <div className={`flex items-center gap-1 rounded-full bg-[#f1f3f4] dark:bg-white/10 p-1 ${selected?.type === 'text' ? '' : 'pointer-events-none opacity-40'}`}>
            <div className="relative" data-font-menu="">
              <button
                type="button"
                aria-label="Font"
                aria-expanded={fontOpen}
                className={`inline-flex h-8 items-center gap-1 rounded-full bg-[#f1f3f4] dark:bg-white/10 pr-2 pl-3 text-sm text-[#202124] dark:text-[#f1f3f4] outline-none hover:bg-[#e8eaed] dark:hover:bg-white/15 ${
                  fontOpen ? 'bg-[#e8eaed] dark:bg-white/15' : ''
                }`}
                onClick={() => {
                  setBackgroundOpen(false);
                  setFontOpen((open) => !open);
                }}
              >
                <span className="max-w-20 truncate" style={{ fontFamily: currentFont.family }}>
                  {currentFont.label}
                </span>
                <HugeiconsIcon icon={ArrowDown01Icon} size={12} strokeWidth={1.75} />
              </button>
              {fontOpen ? (
                <div className="absolute top-10 left-0 z-20 min-w-36 rounded-2xl bg-white p-1 shadow-lg dark:bg-[#2a2a2a]">
                  {SLIDE_FONTS.map((font) => (
                    <button
                      key={font.id}
                      type="button"
                      className={`flex w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-[#e8eaed] dark:hover:bg-white/15 ${
                        font.id === currentFont.id ? 'bg-[#f1f3f4] dark:bg-white/10' : ''
                      }`}
                      style={{ fontFamily: font.family }}
                      onClick={() => {
                        if (selected?.type === 'text') updateBlock(selected.id, { fontFamily: font.id });
                        setFontOpen(false);
                      }}
                    >
                      {font.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <input
              aria-label="Size"
              className="h-8 w-14 appearance-none rounded-full bg-[#f1f3f4] dark:bg-white/10 px-2 text-center text-sm text-[#202124] dark:text-[#f1f3f4] outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              type="number"
              min={10}
              max={96}
              value={selected?.type === 'text' ? selected.fontSize : 28}
              onChange={(event) => {
                if (selected?.type === 'text') updateBlock(selected.id, { fontSize: Number(event.target.value) || 16 });
              }}
            />
            <button
              type="button"
              aria-label="Bold"
              aria-pressed={selected?.type === 'text' && selected.fontWeight >= 600}
              className={`grid size-8 place-items-center rounded-full text-sm font-semibold ${
                selected?.type === 'text' && selected.fontWeight >= 600 ? 'bg-[#e8eaed] dark:bg-white/15 text-[#202124] dark:text-[#f1f3f4]' : 'text-[#5f6368] dark:text-[#c4c7c5] hover:bg-[#f1f3f4] dark:hover:bg-white/10'
              }`}
              onClick={() => {
                if (selected?.type === 'text') updateBlock(selected.id, { fontWeight: selected.fontWeight >= 600 ? 400 : 600 });
              }}
            >
              B
            </button>
            {(
              [
                ['left', TextAlignLeftIcon],
                ['center', TextAlignCenterIcon],
                ['right', TextAlignRightIcon],
              ] as const
            ).map(([align, icon]) => (
              <button
                key={align}
                type="button"
                aria-label={`Align ${align}`}
                aria-pressed={selected?.type === 'text' && selected.align === align}
                className={`grid size-8 place-items-center rounded-full ${
                  selected?.type === 'text' && selected.align === align ? 'bg-[#e8eaed] dark:bg-white/15 text-[#202124] dark:text-[#f1f3f4]' : 'text-[#5f6368] dark:text-[#c4c7c5] hover:bg-[#f1f3f4] dark:hover:bg-white/10'
                }`}
                onClick={() => {
                  if (selected?.type === 'text') updateBlock(selected.id, { align });
                }}
              >
                <HugeiconsIcon icon={icon} size={16} strokeWidth={1.75} />
              </button>
            ))}
            <SlideColor
              label="Text color"
              value={hex(selected?.type === 'text' ? selected.color : '#202124', '#202124')}
              onChange={(color) => {
                if (selected?.type === 'text') updateBlock(selected.id, { color });
              }}
            />
          </div>
          {selected?.type === 'shape' ? (
            <div className="flex items-center gap-1 rounded-full bg-[#f1f3f4] dark:bg-white/10 p-1">
              <SlideColor
                label="Fill"
                value={hex(selected.fill, '#ffffff')}
                onChange={(color) => updateBlock(selected.id, { fill: color })}
              />
              <SlideColor
                label="Line"
                value={hex(selected.stroke, '#d6d3d1')}
                onChange={(color) => updateBlock(selected.id, { stroke: color })}
              />
              <button type="button" className="h-8 rounded-full px-3 text-xs text-[#5f6368] dark:text-[#c4c7c5] hover:bg-[#f1f3f4] dark:hover:bg-white/10" onClick={() => shiftBlock(selected.id, 1)}>
                Forward
              </button>
              <button type="button" className="h-8 rounded-full px-3 text-xs text-[#5f6368] dark:text-[#c4c7c5] hover:bg-[#f1f3f4] dark:hover:bg-white/10" onClick={() => shiftBlock(selected.id, -1)}>
                Back
              </button>
            </div>
          ) : null}
          {selected ? (
            <div className="flex items-center rounded-full bg-[#f1f3f4] dark:bg-white/10 p-0.5">
            <button
              type="button"
              aria-label="Delete"
              className="grid size-8 place-items-center rounded-full text-[#5f6368] dark:text-[#c4c7c5] hover:bg-white dark:hover:bg-white/10"
              onClick={() => removeBlock(selected.id)}
            >
              <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={1.75} />
            </button>
            </div>
          ) : null}
          </div>
        </div>
      )}
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void placeImage(file, 480, 220);
          }}
        />
        <div className={full ? 'flex min-h-0 flex-1 items-center justify-center p-8 pb-28' : 'flex min-h-0 flex-1 items-center justify-center overflow-auto px-8 py-6'}>
          <div className={full ? 'w-[min(92vw,calc((100svh-8rem)*16/9))]' : 'flex w-[min(78rem,calc(100%-2rem))] items-center justify-center rounded-2xl bg-[#e4e6ea] px-16 py-16 dark:bg-[#101010]'}>
            <div className={full ? '' : 'w-full max-w-5xl'}>
            <div
              className="relative shadow-[0_1px_3px_rgba(60,64,67,0.15),0_4px_8px_rgba(60,64,67,0.1)]"
              style={{ containerType: 'inline-size' }}
            >
              <SlideStage
                flush
                background={slide.background || '#ffffff'}
                blocks={blocks}
                selectedId={selectedId}
                editingId={editingId}
                onSelect={selectBlock}
                onEdit={setEditingId}
                onTextMenu={(id, x, y) => {
                  setSelectedId(id);
                  setEditingId(null);
                  setFontOpen(false);
                  setBackgroundOpen(false);
                  setTextMenu({ id, x, y });
                }}
                onMove={(id, x, y) => updateBlock(id, { x, y })}
                onResize={(id, w, h) => updateBlock(id, { w, h })}
                onDropImage={(file, x, y) => void placeImage(file, x, y)}
                onText={(id, text) => updateBlock(id, { text })}
                onPlaceSlot={placePreset}
              />
            {textMenu ? (
              <TextBoxContextMenu
                x={textMenu.x}
                y={textMenu.y}
                canPaste={Boolean(clip)}
                onAction={runTextMenu}
                onClose={() => setTextMenu(null)}
              />
            ) : null}
            </div>
            </div>
          </div>
        </div>
        {full ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-4">
            <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-white px-3 py-2 shadow-lg">
              <button type="button" className={smallButtonClass} disabled={index === 0} onClick={() => { setIndex(index - 1); setSelectedId(null); }}>
                Previous
              </button>
              <span className="px-2 text-xs text-[#5f6368] dark:text-[#c4c7c5]">
                {index + 1} / {steps.length}
              </span>
              <button
                type="button"
                className={smallButtonClass}
                disabled={index >= steps.length - 1}
                onClick={() => { setIndex(index + 1); setSelectedId(null); }}
              >
                Next
              </button>
              <button type="button" className={smallButtonClass} onClick={() => void exitFull()}>
                Exit
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {full ? null : (
        <aside className="my-3 mr-3 ml-1 flex w-72 shrink-0 flex-col overflow-hidden rounded-2xl border border-black/10 bg-white dark:border-white/10 dark:bg-[#1c1c1c]">
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#5f6368] dark:text-[#c4c7c5]">Title</span>
              <input
                className="h-9 w-full rounded-xl bg-[#f1f3f4] dark:bg-white/10 px-3 text-sm text-[#202124] dark:text-[#f1f3f4] outline-none placeholder:text-[#5f6368] dark:placeholder:text-[#9aa0a6]"
                value={title}
                placeholder="Presentation title"
                onChange={(event) => onDetails({ title: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#5f6368] dark:text-[#c4c7c5]">Description</span>
              <textarea
                className="min-h-20 w-full resize-none rounded-xl bg-[#f1f3f4] dark:bg-white/10 px-3 py-2 text-sm text-[#202124] dark:text-[#f1f3f4] outline-none placeholder:text-[#5f6368] dark:placeholder:text-[#9aa0a6]"
                value={description}
                placeholder="Description"
                onChange={(event) => onDetails({ description: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#5f6368] dark:text-[#c4c7c5]">Narrator</span>
              <textarea
                className="min-h-36 w-full resize-none rounded-xl bg-[#f1f3f4] dark:bg-white/10 px-3 py-2 text-sm text-[#202124] dark:text-[#f1f3f4] outline-none placeholder:text-[#5f6368] dark:placeholder:text-[#9aa0a6]"
                value={slide.voiceover}
                placeholder="What the voice says on this slide"
                onChange={(event) => update({ ...slide, voiceover: event.target.value })}
              />
            </label>
          </div>
          {footer ? (
            <div className="border-t border-black/10 px-5 py-5 dark:border-white/10">{footer}</div>
          ) : (
            <div className="flex gap-2 border-t border-black/10 px-4 py-3 dark:border-white/10">
              <Button size="sm" variant="ghost" className="flex-1" onPress={onCancel}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="primary"
                className="flex-1"
                isPending={saving}
                isDisabled={saving || !title.trim()}
                onPress={onSave}
              >
                Save chapter
              </Button>
            </div>
          )}
        </aside>
      )}
      </div>
    </div>
  );
}

export { designedStep };

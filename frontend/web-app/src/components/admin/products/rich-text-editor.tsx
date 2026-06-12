'use client';

import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import ImageExtension from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import Underline from '@tiptap/extension-underline';
import LinkExtension from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Link2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Undo,
  Redo,
  Unlink,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  maxLength?: number;
  className?: string;
}

function ToolbarButton({
  pressed,
  onPress,
  disabled,
  ariaLabel,
  children,
}: {
  pressed?: boolean;
  onPress: () => void;
  disabled?: boolean;
  ariaLabel: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onMouseDown={(e) => {
        e.preventDefault();
        onPress();
      }}
      className={cn(
        'inline-flex items-center justify-center rounded-md h-8 w-8 text-sm transition-colors',
        'hover:bg-muted hover:text-foreground',
        'disabled:pointer-events-none disabled:opacity-40',
        pressed && 'bg-accent text-accent-foreground',
        !pressed && 'text-muted-foreground'
      )}
    >
      {children}
    </button>
  );
}

export function RichTextEditor({
  content,
  onChange,
  placeholder,
  maxLength = 10000,
  className,
}: RichTextEditorProps) {
  const t = useTranslations('admin.products.form.editor');
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [linkUrl, setLinkUrl] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Underline,
      ImageExtension.configure({
        HTMLAttributes: { class: 'max-w-full rounded-md' },
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      LinkExtension.configure({
        openOnClick: false,
        HTMLAttributes: { class: 'text-primary underline' },
      }),
      Placeholder.configure({
        placeholder: placeholder || '',
      }),
    ],
    content,
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      const isEmpty = html === '<p></p>' || html === '';
      onChangeRef.current(isEmpty ? '' : html);
    },
    editorProps: {
      attributes: {
        class:
          'prose prose-sm max-w-none min-h-[200px] px-4 py-3 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_img]:my-3',
      },
      handlePaste: (view, event) => {
        if (maxLength) {
          const text = view.state.doc.textContent;
          const pastedText = event.clipboardData?.getData('text/plain') || '';
          if (text.length + pastedText.length > maxLength) {
            return true;
          }
        }
        return false;
      },
    },
  });

  // Sync external content changes (e.g., form reset)
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      const isEmpty = editor.getHTML() === '<p></p>' || editor.getHTML() === '';
      const contentIsEmpty = content === '' || content === '<p></p>';
      if (isEmpty && contentIsEmpty) return;
      editor.commands.setContent(content || '');
    }
  }, [content, editor]);

  const handleInsertLink = useCallback(() => {
    if (!editor || !linkUrl.trim()) return;
    editor.chain().focus().extendMarkRange('link').setLink({ href: linkUrl.trim() }).run();
    setLinkUrl('');
    setLinkOpen(false);
  }, [editor, linkUrl]);

  const handleRemoveLink = useCallback(() => {
    if (!editor) return;
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    setLinkOpen(false);
  }, [editor]);

  if (!editor) return null;

  const charCount = editor.state.doc.textContent.length;

  return (
    <div className={cn('rounded-md border', className)}>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-0.5 border-b px-2 py-1.5">
        <ToolbarButton
          onPress={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          ariaLabel="Undo"
        >
          <Undo className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          onPress={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          ariaLabel="Redo"
        >
          <Redo className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-6" />

        <ToolbarButton
          pressed={editor.isActive('bold')}
          onPress={() => editor.chain().focus().toggleBold().run()}
          ariaLabel="Bold"
        >
          <Bold className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          pressed={editor.isActive('italic')}
          onPress={() => editor.chain().focus().toggleItalic().run()}
          ariaLabel="Italic"
        >
          <Italic className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          pressed={editor.isActive('underline')}
          onPress={() => editor.chain().focus().toggleUnderline().run()}
          ariaLabel="Underline"
        >
          <UnderlineIcon className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-6" />

        <ToolbarButton
          pressed={editor.isActive('heading', { level: 2 })}
          onPress={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          ariaLabel="Heading 2"
        >
          <Heading2 className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          pressed={editor.isActive('heading', { level: 3 })}
          onPress={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          ariaLabel="Heading 3"
        >
          <Heading3 className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-6" />

        <ToolbarButton
          pressed={editor.isActive('bulletList')}
          onPress={() => editor.chain().focus().toggleBulletList().run()}
          ariaLabel="Bullet list"
        >
          <List className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          pressed={editor.isActive('orderedList')}
          onPress={() => editor.chain().focus().toggleOrderedList().run()}
          ariaLabel="Ordered list"
        >
          <ListOrdered className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-6" />

        <ToolbarButton
          pressed={editor.isActive({ textAlign: 'left' })}
          onPress={() => editor.chain().focus().setTextAlign('left').run()}
          ariaLabel="Align left"
        >
          <AlignLeft className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          pressed={editor.isActive({ textAlign: 'center' })}
          onPress={() => editor.chain().focus().setTextAlign('center').run()}
          ariaLabel="Align center"
        >
          <AlignCenter className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          pressed={editor.isActive({ textAlign: 'right' })}
          onPress={() => editor.chain().focus().setTextAlign('right').run()}
          ariaLabel="Align right"
        >
          <AlignRight className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          pressed={editor.isActive({ textAlign: 'justify' })}
          onPress={() => editor.chain().focus().setTextAlign('justify').run()}
          ariaLabel="Justify"
        >
          <AlignJustify className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-6" />

        {/* Link — inline popover */}
        <Popover open={linkOpen} onOpenChange={(open) => {
          setLinkOpen(open);
          if (open) {
            setLinkUrl(editor.getAttributes('link').href || '');
          }
        }}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={t('insertLink')}
              onMouseDown={(e) => e.preventDefault()}
              className={cn(
                'inline-flex items-center justify-center rounded-md h-8 w-8 text-sm transition-colors',
                'hover:bg-muted hover:text-foreground',
                editor.isActive('link') ? 'bg-accent text-accent-foreground' : 'text-muted-foreground'
              )}
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-3" align="start" side="bottom">
            <div className="space-y-2">
              <p className="text-sm font-medium">{t('insertLink')}</p>
              <Input
                placeholder="https://example.com"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleInsertLink();
                  }
                }}
                name="editor-link-url"
                autoComplete="url"
              />
              <div className="flex gap-2">
                <Button size="sm" className="flex-1" onClick={handleInsertLink} disabled={!linkUrl.trim()}>
                  {t('apply')}
                </Button>
                {editor.isActive('link') && (
                  <Button size="sm" variant="outline" onClick={handleRemoveLink}>
                    <Unlink className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    {t('removeLink')}
                  </Button>
                )}
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Editor content — no extra border, seamless */}
      <EditorContent editor={editor} />

      {/* Character count */}
      {maxLength && (
        <div className="flex justify-end border-t px-3 py-1.5">
          <span
            className={cn(
              'text-xs',
              charCount / maxLength >= 1
                ? 'text-destructive'
                : charCount / maxLength >= 0.8
                  ? 'text-amber-500'
                  : 'text-muted-foreground'
            )}
          >
            <span className="tabular-nums">{charCount}</span>/{maxLength}
          </span>
        </div>
      )}
    </div>
  );
}

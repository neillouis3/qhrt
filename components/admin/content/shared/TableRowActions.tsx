import { Button, Dropdown, Label } from '@heroui/react';

export function TableRowActions({
  name,
  onEdit,
  onPreview,
  onDelete,
}: {
  name: string;
  onEdit?: () => void;
  onPreview?: () => void;
  onDelete?: () => void;
}) {
  return (
    <Dropdown>
      <Button isIconOnly size="sm" variant="ghost" className="rounded-full" aria-label={`Actions for ${name}`}>
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 6.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 12.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 18.75a.75.75 0 110-1.5.75.75 0 010 1.5z"
          />
        </svg>
      </Button>
      <Dropdown.Popover placement="bottom end" className="min-w-40">
        <Dropdown.Menu
          aria-label={`Actions for ${name}`}
          onAction={(key) => {
            if (key === 'edit') onEdit?.();
            if (key === 'preview') onPreview?.();
            if (key === 'delete') onDelete?.();
          }}
        >
          {onEdit ? (
            <Dropdown.Item id="edit" textValue="Edit">
              <Label>Edit</Label>
            </Dropdown.Item>
          ) : null}
          {onPreview ? (
            <Dropdown.Item id="preview" textValue="Preview as member">
              <Label>Preview as member</Label>
            </Dropdown.Item>
          ) : null}
          {onDelete ? (
            <Dropdown.Item id="delete" textValue="Delete" variant="danger">
              <Label>Delete</Label>
            </Dropdown.Item>
          ) : null}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

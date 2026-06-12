import { config } from '@/config';

export interface CategoryTreeItem {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  sortOrder: number;
  active: boolean;
  children?: CategoryTreeItem[];
}

export async function fetchCategoryTree(): Promise<CategoryTreeItem[]> {
  const response = await fetch(
    `${config.apiBaseUrl}${config.endpoints.categories}/tree`
  );
  if (!response.ok) throw new Error('Failed to fetch category tree');
  const result = await response.json();
  return result.data || [];
}

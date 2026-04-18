export interface CreateLibraryBookInput {
  title: string;
  author?: string;
  isbn?: string;
  category?: string;
  copiesTotal?: number;
  copiesAvailable?: number;
  schoolId?: string;
}

export interface UpdateLibraryBookInput {
  title?: string;
  author?: string;
  isbn?: string;
  category?: string;
  copiesTotal?: number;
  copiesAvailable?: number;
}

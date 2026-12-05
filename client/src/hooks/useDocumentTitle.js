import { useEffect } from 'react';

export const useDocumentTitle = (title) => {
  useEffect(() => {
    document.title = title ? `${title} · AscendFi` : 'AscendFi — Track. Manage. Ascend.';
  }, [title]);
};

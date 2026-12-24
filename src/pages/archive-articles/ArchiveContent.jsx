import { useState } from 'react';

import ArchiveArticles from './ArchiveArticles';
import ArchiveSideBar from './ArchiveSideBar';

export default function ArchiveContent() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const handleSearchChange = (value) => {
    setSearch(value);
    setPage(1);
  };

  const handleCategoryChange = (value) => {
    setCategory(value);
    setPage(1);
  };

  const handleSortChange = (value) => {
    setSort(value);
    setPage(1);
  };

  return (
    <div className="container grid grid-cols-12 lg:gap-64 xl:gap-56">
      <div className="col-span-12 lg:col-span-3">
        <ArchiveSideBar
          search={search}
          onSearchChange={handleSearchChange}
          category={category}
          onCategoryChange={handleCategoryChange}
          sort={sort}
          onSortChange={handleSortChange}
        />
      </div>

      <div className="col-span-12 lg:col-span-9">
        <ArchiveArticles
          search={search}
          category={category}
          sort={sort}
          page={page}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

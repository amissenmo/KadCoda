import { Button } from '@base-ui/react';
import { useQuery } from '@tanstack/react-query';

import Spinner from '../../components/ui/Spinner';
import { getArticles } from '../../services/articleApi';
import { enToFaDigits } from '../../services/courseApi';
import Article from '../homepage/Article';

const PAGE_LIMIT = 8;

export default function ArchiveArticles({
  search = '',
  category = '',
  sort = 'newest',
  page = 1,
  onPageChange,
}) {
  const queryParams = {
    page,
    limit: PAGE_LIMIT,
    sort,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(category ? { category } : {}),
  };

  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ['articles', queryParams],
    queryFn: () => getArticles(queryParams),
  });

  const articles = Array.isArray(data?.items) ? data.items : [];
  const currentPage = data?.page || page;
  const totalPages = data?.total_pages || 1;

  return (
    <section className="pt-28 pb-32 md:py-45 lg:pr-40">
      {isLoading ? (
        <div className="flex min-h-300 w-full items-center justify-center">
          <Spinner className="border-primary-600/30 border-t-primary-600 h-40 w-40" />
        </div>
      ) : isError ? (
        <div className="rounded-2xl bg-[#FEE2E2] p-24 text-center text-sm font-bold text-[#B91C1C]">
          خطا در بارگذاری مقالات. لطفاً دوباره تلاش کنید.
        </div>
      ) : articles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 p-40 text-center text-sm text-gray-500">
          مقاله‌ای مطابق با فیلترهای انتخابی شما یافت نشد.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-24 sm:grid-cols-2">
            {articles.map((article) => (
              <Article key={article.id || article.slug} article={article} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-40 flex w-full items-center justify-center gap-12">
              <Button
                type="button"
                disabled={currentPage <= 1 || isFetching}
                onClick={() => onPageChange?.(Math.max(1, currentPage - 1))}
                className="bg-primary-100 text-primary-700 hover:bg-primary-500 cursor-pointer rounded-sm px-16 py-10 text-xs font-bold transition hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                صفحه قبلی
              </Button>

              <span className="text-xs font-bold text-gray-600">
                صفحه {enToFaDigits(currentPage)} از {enToFaDigits(totalPages)}
              </span>

              <Button
                type="button"
                disabled={currentPage >= totalPages || isFetching}
                onClick={() =>
                  onPageChange?.(Math.min(totalPages, currentPage + 1))
                }
                className="bg-primary-500 hover:bg-primary-600 text-primary-100 cursor-pointer rounded-sm px-16 py-10 text-xs font-bold transition hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                صفحه بعدی
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';

import Footer from '../../components/layouts/Footer/index';
import Header from '../../components/layouts/Header/index';
import Spinner from '../../components/ui/Spinner';
import { getArticleBySlug, getArticles } from '../../services/articleApi';
import ArticleBreadcrumb from './ArticleBreadcrumb';
import ArticleContent from './ArticleContent';
import ArticleHeader from './ArticleHeader';
import ArticleTags from './ArticleTags';
import RelatedArticles from './RelatedArticles';
import ShareBox from './ShareBox';

export default function ArticlePage() {
  const { slug } = useParams();

  const {
    data: article,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['article', slug],
    queryFn: () => getArticleBySlug(slug),
    enabled: Boolean(slug),
    retry: false,
  });

  const { data: relatedData } = useQuery({
    queryKey: ['articles', 'related', article?.categorySlug || 'latest'],
    queryFn: () =>
      getArticles({
        ...(article?.categorySlug ? { category: article.categorySlug } : {}),
        sort: 'newest',
        limit: 4,
      }),
    enabled: Boolean(article),
  });

  const relatedArticles = (
    Array.isArray(relatedData?.items) ? relatedData.items : []
  )
    .filter((item) => item.id !== article?.id && item.slug !== article?.slug)
    .slice(0, 3);

  const isNotFound = error?.status === 404;

  return (
    <>
      <Header />

      <main className="container mx-auto px-4 py-24 sm:py-40">
        {isLoading ? (
          <div className="flex min-h-400 items-center justify-center">
            <Spinner className="border-primary-600/30 border-t-primary-600 h-44 w-44" />
          </div>
        ) : isError || !article ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-gray-200 bg-white p-36 text-center shadow-sm">
            <h1 className="text-primary-900 text-xl font-black">
              {isNotFound ? 'مقاله مورد نظر یافت نشد' : 'خطا در بارگذاری مقاله'}
            </h1>
            <p className="mt-12 text-sm text-gray-500">
              {isNotFound
                ? 'ممکن است این مقاله حذف شده یا هنوز منتشر نشده باشد.'
                : 'در دریافت اطلاعات مقاله مشکلی پیش آمد. لطفاً دوباره تلاش کنید.'}
            </p>
            <Link
              to="/articles"
              className="bg-primary-600 hover:bg-primary-700 mt-24 inline-block rounded-xl px-20 py-10 text-xs font-bold text-white transition"
            >
              بازگشت به آرشیو مقالات
            </Link>
          </div>
        ) : (
          <>
            <ArticleBreadcrumb category={article.category} />

            <ArticleHeader article={article} />

            {article.cover && (
              <div className="mx-auto mt-32 max-w-5xl overflow-hidden rounded-2xl">
                <img
                  src={article.cover}
                  alt={article.title}
                  referrerPolicy="no-referrer"
                  className="h-full max-h-520 w-full object-cover"
                />
              </div>
            )}

            <article className="mx-auto mt-40 max-w-3xl">
              <ArticleContent content={article.content_markdown} />
              <ArticleTags tags={article.tags} />
              <ShareBox />
            </article>

            <RelatedArticles articles={relatedArticles} />
          </>
        )}
      </main>

      <Footer />
    </>
  );
}

import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Navigation } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';

import Spinner from '../../components/ui/Spinner';
import { getArticles } from '../../services/articleApi';
import Article from './Article';

export default function Articles() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['articles', { sort: 'newest', limit: 3 }],
    queryFn: () => getArticles({ sort: 'newest', limit: 3 }),
  });

  const articles = Array.isArray(data?.items) ? data.items : [];

  return (
    <section className="py-56 md:py-72 lg:py-96">
      <div className="container mx-auto">
        <div className="mb-40 text-center">
          <h2 className="text-primary text-2xl font-black">آخرین مقالات</h2>
          <p className="text-16 text-alcoal mt-12">
            جدیدترین مقالات و محتواهای آموزشی منتشر شده
          </p>
        </div>

        {isLoading ? (
          <div className="flex min-h-260 w-full items-center justify-center">
            <Spinner className="border-primary-600/30 border-t-primary-600 h-40 w-40" />
          </div>
        ) : isError ? (
          <div className="rounded-2xl bg-[#FEE2E2] p-24 text-center text-sm font-bold text-[#B91C1C]">
            خطا در بارگذاری لیست مقالات
          </div>
        ) : articles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 p-32 text-center text-sm text-gray-500">
            هنوز مقاله‌ای منتشر نشده است.
          </div>
        ) : (
          <>
            <div className="block md:hidden">
              <Swiper
                modules={[Navigation]}
                navigation
                slidesPerView={1.2}
                spaceBetween={16}
                centeredSlides={false}
                className="!px-4"
                dir="rtl"
              >
                {articles.map((article) => (
                  <SwiperSlide key={article.id || article.slug}>
                    <Article article={article} />
                  </SwiperSlide>
                ))}
              </Swiper>
            </div>

            <div className="hidden grid-cols-1 gap-28 md:grid md:grid-cols-2 lg:grid-cols-3">
              {articles.map((article) => (
                <Article key={article.id || article.slug} article={article} />
              ))}
            </div>
          </>
        )}

        <div className="mt-32 flex w-full items-center justify-center">
          <Link
            to="/articles"
            className="shadow-primary-900/30 hover:bg-primary-900 hover:text-primary-50 cursor-pointer rounded-md px-10 py-12 text-sm shadow-xs transition duration-300"
          >
            مشاهده همه مقاله ها
          </Link>
        </div>
      </div>
    </section>
  );
}

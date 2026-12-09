function ListItem({ children, color }) {
  return (
    <li className="flex items-center gap-9">
      <div className="bg-primary-100 text-primary-600 mt-1 flex h-14 w-14 shrink-0 items-center justify-center rounded-full">
        <svg className="h-14 w-14" viewBox="0 0 24 24" fill="none">
          <path
            d="M5 12L10 17L19 8"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <span className={`leading-25 ${color}`}>{children}</span>
    </li>
  );
}

export default function AboutContent() {
  return (
    <section className="pt-45 pb-56 md:pb-72 lg:pb-96">
      <div className="container-layout">
        <div className="relative mx-auto max-w-3xl text-center">
          <span className="text-primary text-lg font-bold">درباره کدکدا</span>

          <h2 className="my-32 text-2xl font-black text-gray-700 sm:text-4xl">
            اولین قدم برای تبدیل شدن به یک برنامه‌نویس حرفه‌ای
          </h2>

          <p className="sm:text-md mt-32 text-xs leading-25 text-gray-600 sm:text-sm">
            کدکدا یک پلتفرم آموزشی تخصصی در حوزه برنامه‌نویسی است که با تمرکز بر
            آموزش‌های پروژه‌محور، محتوای به‌روز و پشتیبانی حرفه‌ای، مسیر یادگیری
            را برای همه ساده‌تر کرده است. هدف ما تنها آموزش نیست؛ بلکه
            آماده‌سازی شما برای ورود به بازار کار و ساختن آینده‌ای حرفه‌ای است.
          </p>

          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 600 180"
            fill="none"
            className="text-primary-200 o absolute -top-5 -left-120 size-95 rotate-180"
          >
            <path
              d="M0 80 C75 40, 150 120, 225 80 S300 40, 375 80 S450 120, 525 80 S600 40, 600 80"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M0 110 C75 70, 150 150, 225 110 S300 70, 375 110 S450 150, 525 110 S600 70, 600 110"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M0 140 C75 100, 150 180, 225 140 S300 100, 375 140 S450 180, 525 140 S600 100, 600 140"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>

          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 600 180"
            fill="none"
            className="text-primary-200 o absolute top-50 -right-120 size-95 rotate-180"
          >
            <path
              d="M0 80 C75 40, 150 120, 225 80 S300 40, 375 80 S450 120, 525 80 S600 40, 600 80"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M0 110 C75 70, 150 150, 225 110 S300 70, 375 110 S450 150, 525 110 S600 70, 600 110"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M0 140 C75 100, 150 180, 225 140 S300 100, 375 140 S450 180, 525 140 S600 100, 600 140"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div className="mt-40 grid gap-8 lg:grid-cols-2">
          <div className="rounded-3xl bg-white p-32 shadow-lg">
            <h3 className="text-primary-900 mb-16 text-xl font-extrabold sm:text-2xl">
              مأموریت ما
            </h3>

            <ul className="mt-8 space-y-16 sm:space-y-24">
              <ListItem color="text-primary-900 text-sm sm:text-md">
                آموزش پروژه‌محور و کاربردی
              </ListItem>
              <ListItem color="text-primary-900 text-sm sm:text-md">
                بروزرسانی مداوم دوره‌ها
              </ListItem>
              <ListItem color="text-primary-900 text-sm sm:text-md">
                پشتیبانی و منتورینگ تخصصی
              </ListItem>
              <ListItem color="text-primary-900 text-sm sm:text-md">
                مسیر یادگیری هدفمند برای هر تکنولوژی
              </ListItem>
            </ul>
          </div>

          {/* <div className="bg-primary shadow-primary-600/40 rounded-3xl p-32 text-white shadow-xl">
            <h3 className="mb-16 text-2xl font-extrabold">چرا کدکدا؟</h3>

            <ul className="mt-8 space-y-24">
              <ListItem color="text-white">دوره‌های جامع و به‌روز</ListItem>
              <ListItem color="text-white">
                اساتید باتجربه و فعال در صنعت
              </ListItem>
              <ListItem color="text-white">جامعه آموزشی پویا</ListItem>
              <ListItem color="text-white">
                دسترسی دائمی به دوره‌ها و آپدیت‌ها
              </ListItem>
            </ul>
          </div> */}

          <div className="bg-primary-50 shadow-primary-100/40 mt-24 rounded-3xl p-32 text-white shadow-xl sm:mt-0">
            <h3 className="text-primary-900 mb-16 text-xl font-extrabold sm:text-2xl">
              چرا کدکدا؟
            </h3>

            <ul className="mt-8 space-y-16 sm:space-y-24">
              <ListItem color="text-primary-900 text-sm sm:text-md">
                دوره‌های جامع و به‌روز
              </ListItem>
              <ListItem color="text-primary-900 text-sm sm:text-md">
                اساتید باتجربه و فعال در صنعت
              </ListItem>
              <ListItem color="text-primary-900 text-sm sm:text-md">
                جامعه آموزشی پویا
              </ListItem>
              <ListItem color="text-primary-900 text-sm sm:text-md">
                دسترسی دائمی به دوره‌ها و آپدیت‌ها
              </ListItem>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

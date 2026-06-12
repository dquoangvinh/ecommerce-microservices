import { getRequestConfig } from 'next-intl/server';

export default getRequestConfig(async () => {
  // Vietnamese only - no locale detection needed
  const locale = 'vi';

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});

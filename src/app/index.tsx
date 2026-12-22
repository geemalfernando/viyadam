import { Redirect } from 'expo-router';

/** The phone app opens straight on the month. The website shows index.web.tsx instead. */
export default function Index() {
  return <Redirect href="/month" />;
}

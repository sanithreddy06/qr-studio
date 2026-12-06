import { MessagePage } from "@/components/layout/message-page";
import { SiteChrome } from "@/components/layout/site-chrome";

export default function NotFound() {
  return (
    <SiteChrome>
      <MessagePage eyebrow="404" title="Page not found">
        <p>The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
      </MessagePage>
    </SiteChrome>
  );
}

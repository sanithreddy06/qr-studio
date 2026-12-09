import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Privacy",
  description:
    "How QR Studio handles your data: QR codes are generated in your browser, nothing you type is uploaded, and there are no accounts, ads or tracking cookies.",
  path: "/privacy",
});

const SECTIONS = [
  {
    title: "Static QR codes never leave your device",
    body: "Everything you type, every logo you upload and every file you export is processed in your browser. QR codes are generated locally with qr-code-styling and verified locally with ZXing. Nothing is uploaded.",
  },
  {
    title: "Hosted pages live inside the QR link",
    body: "Link-in-bio, digital business card, menu, product, event and app pages store their content in the part of the link after #. Browsers never send that part to a server, so QR Studio can't see or keep it. Anyone with the code can read the page, so don't put secrets in it.",
  },
  {
    title: "Dynamic QR codes store only what's needed",
    body: "A dynamic code stores its destination URL, an optional title, a scan counter and the time of the last scan. No IP addresses, locations, devices or cookies are recorded. You manage a code with a secret token kept in your browser; the server only keeps a one-way hash of it. Rate limiting uses a keyed hash of your network address that can't be reversed.",
  },
  {
    title: "History and presets stay in this browser",
    body: "Your history, saved presets, drafts and dynamic-code tokens are stored in this browser's IndexedDB. Clearing site data removes them. Wi-Fi passwords you enter are part of your local history, so clear it on shared computers.",
  },
  {
    title: "No accounts, ads or tracking cookies",
    body: "QR Studio has no sign-up, no advertising and no third-party trackers. It counts page views with Vercel Web Analytics, which sets no cookies and records only the page address (never the part after #), the referring site, and your country, browser and device type. It never sees what you type or the QR codes you make.",
  },
  {
    title: "An anonymous generation counter",
    body: "When you download, copy or bulk-generate codes, the site adds to a daily total of how many codes were made and of which type (for example Wi-Fi or URL). That's all it sends: never the content of the code, its design, or anything about you.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6 sm:py-20">
      <p className="font-mono text-[12px] tracking-wide text-muted-foreground">Privacy</p>
      <h1 className="mt-2 text-[32px] leading-tight font-semibold tracking-[-0.02em]">Private by design</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-muted-foreground">
        QR Studio is a free personal project. It is built so that there is very little data to protect in the first
        place.
      </p>
      <div className="mt-10 grid gap-8">
        {SECTIONS.map((s) => (
          <section key={s.title}>
            <h2 className="text-[16px] font-semibold tracking-tight">{s.title}</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-foreground/80">{s.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

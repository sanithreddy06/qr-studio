import { Studio } from "@/components/studio/studio";
import {
  Breadcrumbs,
  Bullets,
  ContentColumn,
  ContentSection,
  FaqList,
  InlineLink,
  LinkGrid,
  Steps,
  ToolAnchorLink,
} from "@/components/seo/content";
import { pageMetadata } from "@/lib/seo";
import { GUIDE_PAGES, TOOL_PAGES, guideLinks, toolLinks } from "@/lib/site-pages";

const PAGE = TOOL_PAGES.wifi;

export const metadata = pageMetadata({
  title: "Free WiFi QR Code Generator for Guests",
  description:
    "Create a free WiFi QR code so guests can join your network by scanning, without typing the password. Supports WPA/WPA2/WPA3, WEP, open and hidden networks. No sign-up.",
  path: PAGE.path,
});

export default function Page() {
  return (
    <>
      <Studio
        initialTypeId="wifi"
        eyebrow={
          <Breadcrumbs
            className="mb-4"
            crumbs={[
              { name: "Home", path: "/" },
              { name: PAGE.name, path: PAGE.path },
            ]}
          />
        }
        heading={
          <>
            WiFi QR code generator. <span className="text-muted-foreground">Join by scanning.</span>
          </>
        }
        intro="Type your network name and password, and get a QR code that connects phones to your Wi-Fi in one tap. Free, no sign-up, and your password never leaves this browser."
      />

      <ContentColumn>
        <ContentSection title="How to make a WiFi QR code" id="how-to">
          <Steps
            steps={[
              <>
                Enter the <strong>network name (SSID)</strong> exactly as it appears in your phone&apos;s Wi-Fi list.
                It is case-sensitive, so &ldquo;Home_WiFi&rdquo; and &ldquo;home_wifi&rdquo; are different networks.
              </>,
              <>
                Pick the <strong>security type</strong>. Almost every modern router uses WPA2 or WPA3, which is the
                &ldquo;WPA / WPA2 / WPA3&rdquo; option. Choose WEP only for very old equipment, and &ldquo;None&rdquo;
                for an open network with no password.
              </>,
              <>
                Enter the <strong>password</strong>. QR Studio checks it against the rules for that security type (WPA
                passwords are 8 to 63 characters) so you don&apos;t print a code that can&apos;t connect.
              </>,
              <>
                Optionally style it: colours, a frame with a label such as &ldquo;Scan for Wi-Fi&rdquo;, or your logo.
                The live check under the preview confirms the code still decodes to your exact network details.
              </>,
              <>
                Download a PNG for screens and messages, or an SVG or PDF for printing at any size.
              </>,
            ]}
          />
          <p>
            <ToolAnchorLink>Go to the WiFi QR generator above</ToolAnchorLink>.
          </p>
        </ContentSection>

        <ContentSection title="What's inside a WiFi QR code" id="format">
          <p>
            A WiFi QR code holds a short line of text in a format that phone cameras recognise, for example:
          </p>
          <pre className="overflow-x-auto rounded-xl bg-surface-muted px-4 py-3 font-mono text-[13px] text-foreground/85">
            WIFI:T:WPA;S:Cafe Guest;P:espresso2026;;
          </pre>
          <p>
            <code className="font-mono text-[13.5px]">T</code> is the security type,{" "}
            <code className="font-mono text-[13.5px]">S</code> the network name and{" "}
            <code className="font-mono text-[13.5px]">P</code> the password. Special characters such as semicolons
            and colons in your network name or password are escaped automatically, which is one of the most common
            reasons hand-made Wi-Fi codes fail.
          </p>
          <p>
            Because the details are stored in the code itself, it is a static QR code: it never expires and works
            without an internet connection, but if you change your Wi-Fi password you need to make and print a new
            one.
          </p>
        </ContentSection>

        <ContentSection title="Where WiFi QR codes help" id="uses">
          <Bullets
            items={[
              "Cafés, restaurants and co-working spaces: a table card or a sign at the counter answers the most-asked question.",
              "Holiday rentals, guest rooms and hotels: a framed code by the door saves guests from mistyping a long password.",
              "Offices and clinics: put a guest network on the reception desk without reading the password aloud.",
              "Events and classrooms: show the code on the first slide so everyone connects at once.",
              "At home: stick one inside a cupboard door for visiting friends and family.",
            ]}
          />
        </ContentSection>

        <ContentSection title="Tips for a code that always connects" id="tips">
          <Bullets
            items={[
              <>
                Use a <strong>guest network</strong> if your router has one, so the code never shares access to your
                main network.
              </>,
              <>
                For a network that doesn&apos;t broadcast its name, choose the <strong>Hidden Wi-Fi</strong> type in
                the picker. It adds the flag phones need to look for a hidden SSID.
              </>,
              <>
                Print it at least 2 to 3 cm wide, keep plenty of contrast (dark code on a light background), and leave
                a quiet margin around it.
              </>,
              <>
                Add the network name and password in small text under the code for laptops and older phones that
                can&apos;t scan.
              </>,
              <>
                Test the printed code with both an iPhone and an Android phone before you put it up.
              </>,
            ]}
          />
          <p>
            For the full walkthrough, including printing and security advice, read{" "}
            <InlineLink href={GUIDE_PAGES.wifi.path}>how to create a WiFi QR code</InlineLink>.
          </p>
        </ContentSection>

        <FaqList
          faqs={[
            {
              q: "Do WiFi QR codes work on iPhone and Android?",
              a: "Yes. The iPhone Camera app reads Wi-Fi codes on iOS 11 and later, and Android phones read them from the camera or Google Lens on Android 10 and later. You point the camera at the code and tap the prompt to join.",
            },
            {
              q: "Is my Wi-Fi password sent to QR Studio?",
              a: "No. The QR code is generated in your browser and nothing you type is uploaded. If you download or save a code, it is added to the History on this device only; clear it from History if you're on a shared computer.",
            },
            {
              q: "Does a WiFi QR code expire?",
              a: "No. The network name and password are stored in the code, so it keeps working for as long as those details stay the same. If you change the password, generate a new code.",
            },
            {
              q: "Can I see how many people scanned my WiFi QR code?",
              a: "Not for Wi-Fi codes. Phones read the network details directly from the code without visiting any website, so there is nothing to count. Scan counts are available for dynamic QR codes that open a web link.",
            },
            {
              q: "Why does my phone say it can't join the network?",
              a: "Usually the network name or password doesn't match exactly (check capital letters and spaces), the security type is wrong, or the phone is out of range. For WEP networks, keys must be 5 or 13 characters, or 10 or 26 hex digits.",
            },
          ]}
        />

        <LinkGrid title="Related QR code tools" id="related" links={toolLinks(["url", "vcard", "upi", "bulk"])} />
        <LinkGrid title="Guides" id="guides" links={guideLinks(["wifi", "custom"])} />
      </ContentColumn>
    </>
  );
}

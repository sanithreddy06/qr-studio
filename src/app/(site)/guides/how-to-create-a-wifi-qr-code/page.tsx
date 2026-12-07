import { Bullets, ContentSection, InlineLink, Steps } from "@/components/seo/content";
import { GuideLayout, guideMetadata } from "@/components/seo/guide-layout";
import { GUIDE_PAGES, TOOL_PAGES } from "@/lib/site-pages";

const description =
  "A Wi-Fi QR code lets anyone join your network by pointing their phone camera at it. Here's how to make one that connects first time, which security setting to choose, and how to print and place it.";

export const metadata = guideMetadata("wifi", {
  title: "How to Create a WiFi QR Code (Step by Step)",
  description:
    "Make a Wi-Fi QR code that connects first time: find your network name and security type, generate the code free, test it on iPhone and Android, and print it.",
});

const code = (s: string) => <code className="font-mono text-[13.5px]">{s}</code>;

export default function Page() {
  return (
    <GuideLayout
      guide="wifi"
      description={description}
      cta={{ href: TOOL_PAGES.wifi.path, label: "Open the WiFi QR generator" }}
      related={["custom", "staticVsDynamic", "businessCard"]}
    >
      <ContentSection title="What you need before you start" id="before">
        <p>Three details, all of which you can find on your router or in its admin app:</p>
        <Bullets
          items={[
            <>
              <strong>Network name (SSID).</strong> The name you see in your phone&apos;s Wi-Fi list. It must match
              exactly, including capital letters, spaces and symbols.
            </>,
            <>
              <strong>Security type.</strong> Usually printed on the router label or shown in its settings as WPA2,
              WPA3, &ldquo;WPA2/WPA3&rdquo; or similar. Older equipment may say WEP. An open network has none.
            </>,
            <>
              <strong>Password.</strong> Sometimes called the network key or passphrase. WPA passwords are 8 to 63
              characters.
            </>,
          ]}
        />
        <p>
          If you share Wi-Fi with visitors often, consider turning on your router&apos;s <strong>guest network</strong>{" "}
          first and making the code for that. Guests get internet access without seeing devices on your main network,
          and you can change the guest password without disturbing anything else.
        </p>
      </ContentSection>

      <ContentSection title="Step by step" id="steps">
        <Steps
          steps={[
            <>
              Open the <InlineLink href={TOOL_PAGES.wifi.path}>WiFi QR code generator</InlineLink>. The Wi-Fi type is
              already selected.
            </>,
            <>Type the network name exactly as it appears on your devices.</>,
            <>
              Choose the security. Pick <strong>WPA / WPA2 / WPA3</strong> for almost any router made in the last 15
              years, <strong>WEP</strong> only if your router really uses it, and <strong>None</strong> for an open
              network.
            </>,
            <>
              Enter the password. The generator warns you if it can&apos;t be right for the security type you picked,
              for example a WPA password shorter than 8 characters.
            </>,
            <>
              Optionally customise it. A frame with a label such as &ldquo;Scan to join Wi-Fi&rdquo; tells people what
              the code is for. Keep the code dark on a light background.
            </>,
            <>
              Check the badge under the preview. It decodes the code with a real QR reader and confirms the content
              matches your network.
            </>,
            <>Download a PDF or SVG to print, or a PNG to show on a screen or send in a message.</>,
          ]}
        />
      </ContentSection>

      <ContentSection title="How it works" id="how-it-works">
        <p>
          A Wi-Fi QR code contains a single line of text in a format first popularised by the ZXing barcode project and
          now understood by the camera apps on iPhone (iOS 11 and later) and Android (10 and later):
        </p>
        <pre className="overflow-x-auto rounded-xl bg-surface-muted px-4 py-3 font-mono text-[13px] text-foreground/85">
          WIFI:T:WPA;S:Home Network;P:correct-horse-battery;;
        </pre>
        <p>
          {code("T")} is the security type ({code("WPA")}, {code("WEP")} or {code("nopass")}), {code("S")} the network
          name and {code("P")} the password. Hidden networks add {code("H:true")}. Characters that have a meaning in
          this format, namely backslash, semicolon, comma, colon and double quote, must be escaped with a backslash.
          This is the most common reason a hand-made code fails, and QR Studio does it for you.
        </p>
        <p>
          When the phone reads the code, it offers to join the network. No app is installed and no website is visited:
          the phone reads the details straight from the code.
        </p>
      </ContentSection>

      <ContentSection title="Hidden networks" id="hidden">
        <p>
          If your network doesn&apos;t broadcast its name, choose the <strong>Hidden Wi-Fi</strong> type in the
          studio&apos;s type picker instead. It adds the hidden flag, which tells the phone to look for the network
          even though it isn&apos;t in the list. With hidden networks, the exact spelling and capitalisation of the
          name matter even more, because the phone can&apos;t match it against what it sees nearby.
        </p>
      </ContentSection>

      <ContentSection title="Printing and placing the code" id="printing">
        <Bullets
          items={[
            <>
              <strong>Size:</strong> about 3 cm (1.2 in) wide works for a table card read from arm&apos;s length. For a
              wall sign read from a couple of metres away, go to 10 cm or more. A common rule of thumb is that the
              code should be at least a tenth of the scanning distance.
            </>,
            <>
              <strong>Contrast and margin:</strong> dark code, light background, and a clear border around the code
              (the &ldquo;quiet zone&rdquo;). Avoid glossy laminate right under a ceiling light, as glare can stop
              scanning.
            </>,
            <>
              <strong>Write it out too:</strong> print the network name and password underneath in small text. Laptops
              and some older phones can&apos;t scan to join.
            </>,
            <>
              <strong>Test the print:</strong> scan the printed card with at least one iPhone and one Android phone
              before laminating or framing it.
            </>,
          ]}
        />
      </ContentSection>

      <ContentSection title="Security: who should see the code" id="security">
        <p>
          Anyone who can scan the code can join your network, and some phones show the password after joining. Treat
          the printed code like the password itself: put it where your guests are, not facing the street. If the
          password leaks, change it on the router and print a new code, since a Wi-Fi QR code is{" "}
          <InlineLink href={GUIDE_PAGES.staticVsDynamic.path}>static</InlineLink> and can&apos;t be updated.
        </p>
        <p>
          QR Studio builds the code in your browser, so the password is never sent to a server. It is kept in your
          browser&apos;s local history if you save or download the code; clear the History page on shared computers.
        </p>
      </ContentSection>

      <ContentSection title="Troubleshooting" id="troubleshooting">
        <Bullets
          items={[
            <>
              <strong>&ldquo;Unable to join&rdquo;:</strong> check the password and the network name&apos;s
              capitalisation, then confirm the security type.
            </>,
            <>
              <strong>Nothing happens when scanning:</strong> make sure the camera&apos;s QR scanning is enabled (on
              Android, try Google Lens), and that the code is large and sharp enough.
            </>,
            <>
              <strong>Joins, but no internet:</strong> the code worked; the problem is the router or the connection
              behind it.
            </>,
          ]}
        />
      </ContentSection>
    </GuideLayout>
  );
}

export default function HostedLayout({ children }: LayoutProps<"/p">) {
  return <main className="flex-1">{children}</main>;
}

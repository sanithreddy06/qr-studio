export default function HostedLayout({ children }: LayoutProps<"/p">) {
  return <main className="flex-1 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">{children}</main>;
}

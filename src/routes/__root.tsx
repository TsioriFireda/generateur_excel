import { Toaster } from "sonner"
import { TanStackDevtools } from "@tanstack/react-devtools"
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { HeadContent, Link, Scripts, createRootRoute } from "@tanstack/react-router"

import appCss from "../styles.css?url"
import Logo404 from "#/assets/images/404.png"

import { TooltipProvider } from "#/components/ui/tooltip"

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{
				charSet: "utf-8",
			},
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1",
			},
			{
				title: "Generateur Excel",
			},
		],
		links: [
			{
				rel: "stylesheet",
				href: appCss,
			},
			{
				rel: "icon",
				type: "image/xml+svg",
				href: "/favicon.svg"
			}
		],
	}),
	shellComponent: RootDocument,
	notFoundComponent: NotFound
})

function RootDocument({ children }: { children: React.ReactNode }) {
	const queryClient = new QueryClient()

	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<HeadContent />
			</head>
			<body>
				<QueryClientProvider client={queryClient}>
					{/* <ThemeProvider defaultTheme="system" storageKey="theme"> */}
					<TooltipProvider>
						{children}
					</TooltipProvider>
					{/* </ThemeProvider> */}
				</QueryClientProvider>

				<Toaster richColors />

				<TanStackDevtools
					config={{
						position: "bottom-right",
					}}
					plugins={[
						{
							name: "Tanstack Router",
							render: <TanStackRouterDevtoolsPanel />,
						},
					]}
				/>
				<Scripts />
			</body>
		</html>
	)
}

function NotFound() {
	return (
		<section className="w-full h-screen flex flex-col items-center justify-center space-y-6 px-4 text-center">
			<div className="w-full max-w-xs md:max-w-sm">
				<img
					src={Logo404}
					alt="Page introuvable"
					className="w-full h-auto"
				/>
			</div>

			<div className="space-y-3">
				<h1 className="text-2xl font-semibold">Page introuvable</h1>
				<p className="text-muted-foreground">
					La page que vous recherchez n"existe pas ou a été déplacée.
				</p>
			</div>

			<Link
				to="/"
				className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
			>
				Retour à l"accueil
			</Link>
		</section>
	)
}

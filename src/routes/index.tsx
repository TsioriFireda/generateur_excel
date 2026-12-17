import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { useVirtualizer } from "@tanstack/react-virtual"
import { createFileRoute } from "@tanstack/react-router"

import { useForm, Controller } from "react-hook-form"

import {
	useCallback,
	useEffect,
	useMemo,
	useState,
	useTransition,
	useDeferredValue,
	useRef,
} from "react"

import {
	Download,
	PencilLine,
	Save,
	Search,
	Trash2,
	Upload,
	Plus,
	ArrowDownToLine,
} from "lucide-react"

import { toast } from "sonner"
import { Input } from "#/components/ui/input"
import { Button } from "#/components/ui/button"
import { Checkbox } from "#/components/ui/checkbox"

import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "#/components/ui/tooltip"

import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "#/components/ui/input-group"

import {
	Field,
	FieldContent,
	FieldError,
	FieldLabel,
} from "#/components/ui/field"

import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card"

import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "#/components/ui/dialog"

import { EditProductModal } from "#/components/edit-product-modal"

import {
	loadProducts,
	saveProducts
} from "#/lib/storage"

export const Route = createFileRoute("/")({
	component: RouteComponent,
})

const Schema = z.object({
	initiale: z.string().min(1, "L'initiale est requise"),
	ref: z.string(),
	productId: z.number().int().positive(),
	categorie: z.string().min(1, "La catégorie est requise"),
	details: z.string().optional().default(""),
	couleur: z.string().optional().default(""),
	prixVenteAr: z.number().min(0),
	prixAchatAr: z.number().min(0),
})

type SchemaType = z.infer<typeof Schema> & {
	_search?: string
}

function normalizeProduct(item: any): SchemaType {
	const categorie = item.categorie ?? ""
	const details = item.details ?? ""
	const couleur = item.couleur ?? ""
	const ref = item.ref ?? `${item.initiale ?? ""}${item.productId ?? 0}`
	const productId = Number(item.productId) || 0

	return {
		initiale: item.initiale ?? "",
		ref,
		productId,
		categorie,
		details,
		couleur,
		prixVenteAr: Number(item.prixVenteAr) || 0,
		prixAchatAr: Number(item.prixAchatAr) || 0,
		// Champ de recherche pré-calculé (très important pour les perfs)
		_search: `${categorie} ${details} ${couleur} ${ref} ${productId}`.toLowerCase(),
	}
}

function RouteComponent() {
	const columns = 2
	const parentRef = useRef<HTMLDivElement>(null)

	const [localData, setLocalData] = useState<SchemaType[]>([])
	const [searchTerms, setSearchTerms] = useState("")
	const deferredSearch = useDeferredValue(searchTerms)
	const [rememberPrice, setRememberPrice] = useState(false)
	const [isPending, startTransition] = useTransition()

	const [productToEdit, setProductToEdit] = useState<SchemaType | null>(null)
	const [productToDelete, setProductToDelete] = useState<SchemaType | null>(null)

	const [reindexOpen, setReindexOpen] = useState(false)
	const [startIndex, setStartIndex] = useState(1)

	// Mode insertion
	const [insertMode, setInsertMode] = useState(false)
	const [insertAtId, setInsertAtId] = useState<number | "">("")

	const {
		control,
		handleSubmit,
		setValue,
		watch,
	} = useForm<SchemaType>({
		// @ts-expect-error
		resolver: zodResolver(Schema),
		defaultValues: {
			initiale: "",
			ref: "",
			productId: 1,
			categorie: "",
			details: "",
			couleur: "",
			prixVenteAr: 0,
			prixAchatAr: 0,
		},
	})

	const initiale = watch("initiale")
	const productId = watch("productId")
	const ref = `${initiale}${productId}`

	const isFiltering = searchTerms !== deferredSearch

	// ========== LISTE FILTRÉE (optimisée) ==========
	const filteredItems = useMemo(() => {
		const term = deferredSearch.trim().toLowerCase()
		const sorted = [...localData].sort((a, b) => b.productId - a.productId)

		if (!term) return sorted

		return sorted.filter((item) =>
			(item._search ?? "").includes(term)
		)
	}, [localData, deferredSearch])

	const rowVirtualizer = useVirtualizer({
		count: Math.ceil(filteredItems.length / columns),
		getScrollElement: () => parentRef.current,
		estimateSize: () => 140,
		overscan: 6
	})

	// ========== PERSISTENCE ==========
	const persist = useCallback(async (data: SchemaType[]) => {
		// On s'assure que _search est toujours présent
		const normalized = data.map(normalizeProduct)
		setLocalData(normalized)
		await saveProducts(normalized)
	}, [])

	// ========== ACTIONS ==========
	const handleSelection = useCallback((product: SchemaType) => {
		setProductToEdit(product)
	}, [])

	const handleDelete = useCallback((product: SchemaType) => {
		setProductToDelete(product)
	}, [])

	const confirmDelete = useCallback(async () => {
		if (!productToDelete) return

		const newData = localData.filter(
			(p) => p.productId !== productToDelete.productId
		)
		await persist(newData)

		toast.success("Produit supprimé", {
			description: `${productToDelete.ref} — ${productToDelete.categorie}`,
		})
		setProductToDelete(null)
	}, [productToDelete, localData, persist])

	const handleReindex = useCallback(async () => {
		const start = Number(startIndex)

		if (isNaN(start) || start < 1) {
			toast.error("L'index de départ doit être un nombre ≥ 1")
			return
		}

		// On trie d'abord par productId actuel pour garder l'ordre logique
		const sorted = [...localData].sort((a, b) => a.productId - b.productId)

		const reindexed = sorted.map((product, index) => {
			const newId = start + index
			return normalizeProduct({
				...product,
				productId: newId,
				ref: `${product.initiale}${newId}`,
			})
		})

		await persist(reindexed)

		toast.success("Réindexation terminée", {
			description: `Les produits vont maintenant de ${start} à ${start + reindexed.length - 1}`,
		})

		setReindexOpen(false)
	}, [localData, startIndex, persist])

	const handleUpdateProduct = useCallback(
		async (updated: SchemaType) => {
			const newData = localData.map((p) =>
				p.productId === updated.productId
					? normalizeProduct(updated)
					: p
			)
			await persist(newData)
		},
		[localData, persist]
	)

	const handleImport = useCallback(
		(e: React.ChangeEvent<HTMLInputElement>) => {
			const file = e.target.files?.[0]
			if (!file) return

			const reader = new FileReader()
			reader.onload = async (event) => {
				try {
					const json = JSON.parse(event.target?.result as string)

					if (!Array.isArray(json)) {
						toast.error("Le fichier JSON doit contenir un tableau de produits")
						return
					}

					const normalized = json.map(normalizeProduct)

					if (localData.length > 0) {
						const ok = window.confirm(
							`Vous avez déjà ${localData.length} produit(s).\n\nVoulez-vous remplacer toutes les données par l'import ?`
						)
						if (!ok) return
					}

					await persist(normalized)
					toast.success(`${normalized.length} produit(s) importé(s)`)
				} catch (err) {
					toast.error("Fichier JSON invalide")
					console.error(err)
				}
			}

			reader.readAsText(file)
			e.target.value = ""
		},
		[localData.length, persist]
	)

	const handleDownload = useCallback(() => {
		if (localData.length === 0) {
			toast.error("Aucun produit à télécharger")
			return
		}

		// On enlève le champ _search avant d'exporter
		const clean = localData.map(({ _search, ...rest }) => rest)

		const blob = new Blob([JSON.stringify(clean, null, 2)], {
			type: "application/json",
		})
		const url = URL.createObjectURL(blob)
		const a = document.createElement("a")
		a.href = url
		a.download = `produits-${new Date().toISOString().slice(0, 10)}.json`
		a.click()
		URL.revokeObjectURL(url)
		toast.success("Fichier JSON téléchargé")
	}, [localData])

	// ========== SUBMIT (ajout + insertion) ==========
	const onSubmit = async (data: SchemaType) => {
		const baseProduct = normalizeProduct({
			...data,
			ref: `${data.initiale}${data.productId}`,
			prixVenteAr: data.prixVenteAr * 1000,
			prixAchatAr: data.prixAchatAr * 1000,
		})

		let newData: SchemaType[]

		if (insertMode && insertAtId !== "") {
			const targetId = Number(insertAtId)

			if (isNaN(targetId) || targetId < 1) {
				toast.error("ID d'insertion invalide")
				return
			}

			// Décale tous les produits >= targetId
			newData = localData.map((p) => {
				if (p.productId >= targetId) {
					const newId = p.productId + 1
					return normalizeProduct({
						...p,
						productId: newId,
						ref: `${p.initiale}${newId}`,
					})
				}
				return p
			})

			baseProduct.productId = targetId
			baseProduct.ref = `${baseProduct.initiale}${targetId}`
			baseProduct._search = `${baseProduct.categorie} ${baseProduct.details} ${baseProduct.couleur} ${baseProduct.ref} ${targetId}`.toLowerCase()

			newData.push(baseProduct)
			newData.sort((a, b) => a.productId - b.productId)

			toast.success("Produit inséré", {
				description: `${baseProduct.ref} inséré à la position ${targetId}`,
			})
		} else {
			newData = [...localData, baseProduct]
			toast.success("Produit ajouté", {
				description: `${baseProduct.ref} — ${baseProduct.categorie}`,
			})
		}

		await persist(newData)

		// Reset form
		setValue("details", "")
		const maxId = Math.max(...newData.map((p) => p.productId), 0)
		setValue("productId", maxId + 1)

		if (!rememberPrice) {
			setValue("prixAchatAr", 0)
			setValue("prixVenteAr", 0)
		}

		setInsertMode(false)
		setInsertAtId("")
	}

	// ========== EFFECTS ==========
	useEffect(() => {
		setValue("ref", ref)
	}, [ref, setValue])

	useEffect(() => {
		loadProducts<any>().then((data) => {
			startTransition(() => {
				setLocalData(data.map(normalizeProduct))
			})
		})
	}, [])

	useEffect(() => {
		if (localData.length === 0) return

		const last = localData.reduce((a, b) =>
			a.productId > b.productId ? a : b
		)

		setValue("initiale", last.initiale)
		setValue("categorie", last.categorie)
		setValue("details", last.details ?? "")
		setValue("productId", last.productId + 1)
	}, [localData.length, setValue])

	// ========== RENDER ==========
	return (
		<main className="w-full h-screen grid grid-cols-2">
			{/* ========== LISTE ========== */}
			<section className="p-4 flex flex-col border shadow min-h-0 overflow-hidden space-y-2">
				<div className="flex items-center justify-between gap-2 flex-wrap">
					<span className="text-sm font-medium">
						{searchTerms.trim()
							? `${filteredItems.length} résultat(s) / ${localData.length}`
							: `${localData.length} produit(s)`}
						{(isPending || isFiltering) && (
							<span className="ml-2 text-muted-foreground animate-pulse">
								…
							</span>
						)}
					</span>

					<div className="flex items-center gap-2">
						<label>
							<input
								type="file"
								accept=".json,application/json"
								onChange={handleImport}
								className="hidden"
							/>
							<Button
								variant="outline"
								nativeButton={false}
								render={<span className="cursor-pointer flex items-center gap-1.5" />}
							>
								<Upload className="size-4" />
								Importer
							</Button>
						</label>

						<Button variant="outline" onClick={handleDownload}>
							<Download className="size-4" />
							Exporter
						</Button>

						<Button
							variant="outline"
							onClick={() => {
								setStartIndex(1)
								setReindexOpen(true)
							}}
						>
							Réindexer
						</Button>
					</div>
				</div>

				<InputGroup>
					<InputGroupAddon>
						<Search className="size-4" />
					</InputGroupAddon>
					<InputGroupInput
						value={searchTerms}
						onChange={(e) => setSearchTerms(e.target.value)}
						placeholder="Recherche instantanée..."
					/>
				</InputGroup>

				<div
					ref={parentRef}
					className="flex-1 min-h-0 mt-2 overflow-auto"
				>
					<div
						style={{
							height: `${rowVirtualizer.getTotalSize()}px`,
							width: "100%",
							position: "relative"
						}}
					>
						{rowVirtualizer.getVirtualItems().map((virtualRow) => {
							const startIndex = virtualRow.index * columns

							return (
								<div
									key={virtualRow.key}
									style={{
										position: "absolute",
										top: 0,
										left: 0,
										width: "100%",
										height: `${virtualRow.size}px`,
										transform: `translateY(${virtualRow.start}px)`
									}}
									className="grid grid-cols-2 gap-2 px-1"
								>
									{Array.from({ length: columns }).map((_, colIndex) => {
										const item = filteredItems[startIndex + colIndex]
										if (!item) return <div key={colIndex} />

										return (
											<Card key={item.productId} className="group border h-full">
												{/* ... ton contenu de Card inchangé ... */}
												<CardHeader className="pb-2">
													<CardTitle className="flex items-center justify-between gap-2 overflow-hidden">
														<Tooltip>
															<TooltipTrigger className="truncate text-left text-sm font-medium">
																{item.categorie}
																{item.details && ` ${item.details}`}
																{item.couleur && ` ${item.couleur}`}
															</TooltipTrigger>
															<TooltipContent>
																{item.categorie}
																{item.details && ` ${item.details}`}
																{item.couleur && ` ${item.couleur}`}
															</TooltipContent>
														</Tooltip>

														<div className="hidden group-hover:flex items-center gap-1 shrink-0">
															<Button
																size="icon"
																variant="ghost"
																title="Insérer après"
																onClick={() => {
																	setInsertMode(true)
																	setInsertAtId(item.productId + 1)
																	setValue("productId", item.productId + 1)
																	setValue("initiale", item.initiale)
																}}
															>
																<ArrowDownToLine className="size-4" />
															</Button>
															<Button
																size="icon"
																variant="outline"
																onClick={() => handleSelection(item)}
															>
																<PencilLine className="size-4" />
															</Button>
															<Button
																size="icon"
																variant="outline"
																className="text-destructive"
																onClick={() => handleDelete(item)}
															>
																<Trash2 className="size-4" />
															</Button>
														</div>
													</CardTitle>
													<CardDescription>
														ID: {item.productId} — {item.ref}
													</CardDescription>
												</CardHeader>
												<CardContent className="pt-0 text-sm text-muted-foreground">
													<div>• Achat : {item.prixAchatAr.toLocaleString()} Ar</div>
													<div>• Vente : {item.prixVenteAr.toLocaleString()} Ar</div>
												</CardContent>
											</Card>
										)
									})}
								</div>
							)
						})}
					</div>
				</div>
			</section>

			{/* ========== FORMULAIRE ========== */}
			<section className="flex items-center justify-center p-4 overflow-y-auto">
				<form
					className="w-full max-w-lg"
					// @ts-expect-error
					onSubmit={handleSubmit(onSubmit)}
				>
					<Card>
						<CardHeader>
							<div className="flex items-center justify-between gap-2">
								<CardTitle>
									{insertMode ? "Insérer un produit" : "Nouveau produit"}
								</CardTitle>

								{insertMode && (
									<Button
										type="button"
										variant="ghost"
										size="sm"
										onClick={() => {
											setInsertMode(false)
											setInsertAtId("")
										}}
									>
										Annuler
									</Button>
								)}
							</div>

							<div className="flex items-center justify-between text-sm text-muted-foreground">
								<span>ID : {productId}</span>
								<span>
									Réf : <strong>{ref || "—"}</strong>
								</span>
							</div>
						</CardHeader>

						<CardContent className="space-y-4">
							{insertMode && (
								<div className="rounded-lg border border-dashed p-3 bg-muted/40 space-y-2">
									<p className="text-sm font-medium">
										Insertion à la position :
									</p>
									<Input
										type="number"
										min={1}
										value={insertAtId}
										onChange={(e) => {
											const v = e.target.value
											setInsertAtId(v === "" ? "" : Number(v))
											if (v) setValue("productId", Number(v))
										}}
										placeholder="ID cible (ex: 42)"
									/>
									<p className="text-xs text-muted-foreground">
										Tous les produits ≥ cet ID seront décalés (+1)
									</p>
								</div>
							)}

							<Controller
								control={control}
								name="initiale"
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel>Initiale de la référence</FieldLabel>
										<Input
											{...field}
											placeholder="Ex: MO, MA..."
											aria-invalid={fieldState.invalid}
										/>
										{fieldState.error && (
											<FieldError errors={[fieldState.error]} />
										)}
									</Field>
								)}
							/>

							<Controller
								control={control}
								name="categorie"
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel>Catégorie</FieldLabel>
										<Input
											{...field}
											placeholder="Exemple: Ail, Amortisseur..."
											aria-invalid={fieldState.invalid}
										/>
										{fieldState.error && (
											<FieldError errors={[fieldState.error]} />
										)}
									</Field>
								)}
							/>

							<Controller
								control={control}
								name="details"
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel>Détails</FieldLabel>
										<Input
											{...field}
											placeholder="Exemple: 2 Ressort, 4T..."
											aria-invalid={fieldState.invalid}
										/>
									</Field>
								)}
							/>

							<Controller
								control={control}
								name="couleur"
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel>Couleur</FieldLabel>
										<Input
											{...field}
											placeholder="Exemple: Noir, Rouge..."
											aria-invalid={fieldState.invalid}
										/>
									</Field>
								)}
							/>

							<div className="grid grid-cols-2 gap-3">
								<Controller
									control={control}
									name="prixAchatAr"
									render={({ field }) => (
										<Field>
											<FieldLabel>Prix d'achat (Ar)</FieldLabel>
											<Input
												type="number"
												min={0}
												step="any"
												value={field.value === 0 ? "" : field.value}
												onChange={(e) =>
													field.onChange(
														e.target.value === ""
															? 0
															: Number(e.target.value)
													)
												}
											/>
										</Field>
									)}
								/>

								<Controller
									control={control}
									name="prixVenteAr"
									render={({ field }) => (
										<Field>
											<FieldLabel>Prix de vente (Ar)</FieldLabel>
											<Input
												type="number"
												min={0}
												step="any"
												value={field.value === 0 ? "" : field.value}
												onChange={(e) =>
													field.onChange(
														e.target.value === ""
															? 0
															: Number(e.target.value)
													)
												}
											/>
										</Field>
									)}
								/>
							</div>

							<Field>
								<FieldContent className="flex items-center gap-2">
									<Checkbox
										id="rememberPrice"
										checked={rememberPrice}
										onCheckedChange={(checked) =>
											setRememberPrice(!!checked)
										}
									/>
									<FieldLabel
										htmlFor="rememberPrice"
										className="cursor-pointer font-normal"
									>
										Se souvenir des prix
									</FieldLabel>
								</FieldContent>
							</Field>
						</CardContent>

						<CardFooter className="flex justify-between gap-2">
							{!insertMode && (
								<Button
									type="button"
									variant="outline"
									onClick={() => {
										setInsertMode(true)
										setInsertAtId(productId)
									}}
								>
									<Plus className="size-4" />
									Insérer à une position
								</Button>
							)}

							<Button type="submit" className="ms-auto">
								<Save className="size-4" />
								{insertMode ? "Insérer" : "Sauvegarder"}
							</Button>
						</CardFooter>
					</Card>
				</form>
			</section>

			{/* ========== MODALS ========== */}
			<EditProductModal
				productToEdit={productToEdit}
				setProductToEdit={setProductToEdit}
				onUpdate={handleUpdateProduct}
			/>

			<Dialog
				open={!!productToDelete}
				onOpenChange={(open) => !open && setProductToDelete(null)}
			>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>Supprimer le produit ?</DialogTitle>
						<DialogDescription>
							Êtes-vous sûr de vouloir supprimer{" "}
							<strong>
								{productToDelete?.categorie}
								{productToDelete?.details &&
									` ${productToDelete.details}`}
								{productToDelete?.couleur &&
									` ${productToDelete.couleur}`}
							</strong>{" "}
							(Réf: {productToDelete?.ref}) ?
							<br />
							Cette action est irréversible.
						</DialogDescription>
					</DialogHeader>

					<DialogFooter className="gap-2 sm:gap-0">
						<Button
							variant="outline"
							onClick={() => setProductToDelete(null)}
						>
							Annuler
						</Button>
						<Button variant="destructive" onClick={confirmDelete}>
							<Trash2 className="size-4" />
							Supprimer
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<Dialog open={reindexOpen} onOpenChange={setReindexOpen}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>Réindexer les produits</DialogTitle>
						<DialogDescription>
							Choisissez le premier index. Tous les produits seront
							renumérotés séquentiellement à partir de ce numéro.
							<br />
							<span className="text-destructive font-medium">
								Les références (ref) seront aussi mises à jour.
							</span>
						</DialogDescription>
					</DialogHeader>

					<div className="space-y-3 py-2">
						<div className="space-y-1.5">
							<label className="text-sm font-medium">
								Index de départ
							</label>
							<Input
								type="number"
								min={1}
								value={startIndex}
								onChange={(e) => setStartIndex(Number(e.target.value) || 1)}
								placeholder="1"
							/>
						</div>

						<p className="text-sm text-muted-foreground">
							Exemple : si vous mettez <strong>1</strong>, les produits
							deviendront ID 1, 2, 3, 4…
						</p>
					</div>

					<DialogFooter className="gap-2">
						<Button variant="outline" onClick={() => setReindexOpen(false)}>
							Annuler
						</Button>
						<Button onClick={handleReindex}>
							Réindexer maintenant
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</main>
	)
}
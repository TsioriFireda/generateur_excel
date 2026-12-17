import { z } from "zod"
import { useEffect } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { Save } from "lucide-react"
import { toast } from "sonner"

import { Input } from "./ui/input"
import { Button } from "./ui/button"

import {
    Field,
    FieldError,
    FieldLabel
} from "./ui/field"

import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from "#/components/ui/dialog"

const Schema = z.object({
    initiale: z.string().min(1, "Requis"),
    ref: z.string(),
    productId: z.number(),
    categorie: z.string().min(1, "La catégorie est requise"),
    details: z.string().optional().default(""),
    couleur: z.string().optional().default(""),
    prixVenteAr: z.number().min(0),
    prixAchatAr: z.number().min(0)
})

export type ProductSchemaType = z.infer<typeof Schema>

type Props = {
    productToEdit: ProductSchemaType | null
    setProductToEdit: React.Dispatch<React.SetStateAction<ProductSchemaType | null>>
    onUpdate: (updatedProduct: ProductSchemaType) => void
}

export function EditProductModal({
    productToEdit,
    setProductToEdit,
    onUpdate
}: Props) {
    const {
        control,
        handleSubmit,
        reset
    } = useForm<ProductSchemaType>({
        // @ts-ignore
        resolver: zodResolver(Schema),
        defaultValues: {
            initiale: "",
            ref: "",
            productId: 1,
            categorie: "",
            details: "",
            couleur: "",
            prixVenteAr: 0,
            prixAchatAr: 0
        }
    })

    // Remplit le formulaire quand on ouvre le modal
    useEffect(() => {
        if (productToEdit) {
            reset({
                ...productToEdit,
                details: productToEdit.details ?? "",
                couleur: productToEdit.couleur ?? "",
                // On divise par 1000 pour afficher le prix "humain"
                prixAchatAr: productToEdit.prixAchatAr / 1000,
                prixVenteAr: productToEdit.prixVenteAr / 1000
            })
        }
    }, [productToEdit, reset])

    const onSubmit = (data: ProductSchemaType) => {
        if (!productToEdit) return

        const updatedProduct: ProductSchemaType = {
            ...data,
            // On remet les prix en "stockage" (* 1000)
            prixAchatAr: data.prixAchatAr * 1000,
            prixVenteAr: data.prixVenteAr * 1000,
            // On reconstruit la ref au cas où l'initiale aurait changé
            ref: `${data.initiale}${data.productId}`
        }

        onUpdate(updatedProduct)
        setProductToEdit(null)

        toast.success("Produit modifié", {
            description: `${updatedProduct.ref} — ${updatedProduct.categorie}`
        })
    }

    const title = productToEdit
        ? `${productToEdit.categorie}${productToEdit.details ? " " + productToEdit.details : ""}${productToEdit.couleur ? " " + productToEdit.couleur : ""}`
        : ""

    return (
        <Dialog
            open={!!productToEdit}
            onOpenChange={(isOpen) => {
                if (!isOpen) setProductToEdit(null)
            }}
        >
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Modifier {title}</DialogTitle>
                    <DialogDescription>
                        Réf : {productToEdit?.ref}
                    </DialogDescription>
                </DialogHeader>

                <form
                    className="space-y-3"
                    // @ts-ignore
                    onSubmit={handleSubmit(onSubmit)}
                >
                    {/* Initiale */}
                    <Controller
                        control={control}
                        name="initiale"
                        render={({ field, fieldState }) => (
                            <Field data-invalid={fieldState.invalid}>
                                <FieldLabel htmlFor={"m-" + field.name}>Initiale</FieldLabel>
                                <Input
                                    {...field}
                                    id={"m-" + field.name}
                                    placeholder="Ex: MO, MA..."
                                    aria-invalid={fieldState.invalid}
                                />
                                {fieldState.error && <FieldError errors={[fieldState.error]} />}
                            </Field>
                        )}
                    />

                    {/* Catégorie */}
                    <Controller
                        control={control}
                        name="categorie"
                        render={({ field, fieldState }) => (
                            <Field data-invalid={fieldState.invalid}>
                                <FieldLabel htmlFor={"m-" + field.name}>Catégorie</FieldLabel>
                                <Input
                                    {...field}
                                    id={"m-" + field.name}
                                    placeholder="Exemple: Ail, Amortisseur..."
                                    aria-invalid={fieldState.invalid}
                                />
                                {fieldState.error && <FieldError errors={[fieldState.error]} />}
                            </Field>
                        )}
                    />

                    {/* Détails */}
                    <Controller
                        control={control}
                        name="details"
                        render={({ field, fieldState }) => (
                            <Field data-invalid={fieldState.invalid}>
                                <FieldLabel htmlFor={"m-" + field.name}>Détails</FieldLabel>
                                <Input
                                    {...field}
                                    id={"m-" + field.name}
                                    placeholder="Exemple: 2 Ressort, 4T..."
                                    aria-invalid={fieldState.invalid}
                                />
                                {fieldState.error && <FieldError errors={[fieldState.error]} />}
                            </Field>
                        )}
                    />

                    {/* Couleur */}
                    <Controller
                        control={control}
                        name="couleur"
                        render={({ field, fieldState }) => (
                            <Field data-invalid={fieldState.invalid}>
                                <FieldLabel htmlFor={"m-" + field.name}>Couleur</FieldLabel>
                                <Input
                                    {...field}
                                    id={"m-" + field.name}
                                    placeholder="Exemple: Noir, Rouge..."
                                    aria-invalid={fieldState.invalid}
                                />
                                {fieldState.error && <FieldError errors={[fieldState.error]} />}
                            </Field>
                        )}
                    />

                    {/* Prix */}
                    <div className="grid grid-cols-2 gap-3">
                        <Controller
                            control={control}
                            name="prixAchatAr"
                            render={({ field, fieldState }) => (
                                <Field data-invalid={fieldState.invalid}>
                                    <FieldLabel htmlFor={"m-" + field.name}>Prix d'achat (Ar)</FieldLabel>
                                    <Input
                                        {...field}
                                        type="number"
                                        min={0}
                                        step="any"
                                        id={"m-" + field.name}
                                        value={field.value === 0 ? "" : field.value}
                                        onChange={(e) => {
                                            const val = e.target.value
                                            field.onChange(val === "" ? 0 : Number(val))
                                        }}
                                        aria-invalid={fieldState.invalid}
                                    />
                                    {fieldState.error && <FieldError errors={[fieldState.error]} />}
                                </Field>
                            )}
                        />

                        <Controller
                            control={control}
                            name="prixVenteAr"
                            render={({ field, fieldState }) => (
                                <Field data-invalid={fieldState.invalid}>
                                    <FieldLabel htmlFor={"m-" + field.name}>Prix de vente (Ar)</FieldLabel>
                                    <Input
                                        {...field}
                                        type="number"
                                        min={0}
                                        step="any"
                                        id={"m-" + field.name}
                                        value={field.value === 0 ? "" : field.value}
                                        onChange={(e) => {
                                            const val = e.target.value
                                            field.onChange(val === "" ? 0 : Number(val))
                                        }}
                                        aria-invalid={fieldState.invalid}
                                    />
                                    {fieldState.error && <FieldError errors={[fieldState.error]} />}
                                </Field>
                            )}
                        />
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0">
                        <DialogClose render={<Button type="button" variant="outline" />}>
                            Annuler
                        </DialogClose>

                        <Button type="submit">
                            <Save className="size-4" />
                            Enregistrer
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
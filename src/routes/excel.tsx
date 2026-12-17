// src/routes/excel.tsx
import { createFileRoute } from "@tanstack/react-router"
import { useState, useCallback } from "react"
import ExcelJS from "exceljs"
import { Upload, FileSpreadsheet, Download } from "lucide-react"
import { toast } from "sonner"

import { Button } from "#/components/ui/button"
import { Input } from "#/components/ui/input"
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "#/components/ui/card"
import { Label } from "#/components/ui/label"

export const Route = createFileRoute("/excel")({
    component: RouteComponent,
})

type Product = {
    initiale: string
    ref: string
    productId: number
    categorie: string
    details?: string
    couleur?: string
    prixVenteAr: number
    prixAchatAr: number
}

function RouteComponent() {
    const [products, setProducts] = useState<Product[]>([])
    const [title, setTitle] = useState("PRIX AUTO")
    const [fileName, setFileName] = useState<string | null>(null)
    const [headerColor, setHeaderColor] = useState("#1565C0") // bleu par défaut

    const handleFileChange = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0]
            if (!file) return

            const reader = new FileReader()
            reader.onload = (event) => {
                try {
                    const json = JSON.parse(event.target?.result as string)
                    if (!Array.isArray(json)) {
                        toast.error("Le fichier doit contenir un tableau de produits")
                        return
                    }
                    setProducts(json)
                    setFileName(file.name)
                    toast.success(`${json.length} produit(s) chargé(s)`)
                } catch (err) {
                    toast.error("Fichier JSON invalide")
                    console.error(err)
                }
            }
            reader.readAsText(file)
            e.target.value = ""
        },
        []
    )

    const handleExport = useCallback(async () => {
        if (products.length === 0) {
            toast.error("Aucun produit à exporter")
            return
        }
        if (!title.trim()) {
            toast.error("Veuillez saisir un titre")
            return
        }

        const workbook = new ExcelJS.Workbook()
        const sheet = workbook.addWorksheet("Prix")

        // ==================== MISE EN PAGE A4 ====================
        sheet.pageSetup = {
            paperSize: 9, // A4
            orientation: "portrait",
            scale: 100,
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 0,
            horizontalCentered: true,
            verticalCentered: false,
            margins: {
                left: 0.4,
                right: 0.4,
                top: 0.3,
                bottom: 0.3,
                header: 0.2,
                footer: 0.3,
            },
        }

        // Pas d'en-tête ni de pied de page d'impression
        sheet.headerFooter = {
            oddHeader: "",
            oddFooter: "",
            evenHeader: "",
            evenFooter: "",
        }

        // ==================== LARGEURS DES COLONNES ====================
        sheet.columns = [
            { key: "n", width: 7 },
            { key: "ref", width: 11 },
            { key: "nom", width: 48 },
            { key: "fmg", width: 18 },
            { key: "ariary", width: 18 },
        ]

        // Couleur choisie (on enlève le # pour ExcelJS)
        const colorARGB = "FF" + headerColor.replace("#", "").toUpperCase()

        // ==================== TITRE ====================
        sheet.mergeCells("A1:E1")
        const titleCell = sheet.getCell("A1")
        titleCell.value = title.toUpperCase()
        titleCell.font = {
            name: "Calibri",
            size: 16,
            bold: true,
            color: { argb: "FFFFFFFF" },
        }
        titleCell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: colorARGB },
        }
        titleCell.alignment = {
            horizontal: "center",
            vertical: "middle",
        }
        titleCell.border = {
            top: { style: "thin", color: { argb: "FFCCCCCC" } },
            bottom: { style: "thin", color: { argb: "FFCCCCCC" } },
            left: { style: "thin", color: { argb: "FFCCCCCC" } },
            right: { style: "thin", color: { argb: "FFCCCCCC" } },
        }
        sheet.getRow(1).height = 30

        // ==================== EN-TÊTES ====================
        const headerRow = sheet.getRow(2)
        headerRow.values = [
            "n°",
            "Réf",
            "NOM DE L'ÉLÉMENT",
            "PRIX en Fmg",
            "PRIX en Ariary",
        ]
        headerRow.height = 22

        headerRow.eachCell((cell) => {
            cell.font = {
                name: "Calibri",
                size: 12,
                bold: true,
                color: { argb: "FFFFFFFF" },
            }
            cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: colorARGB },
            }
            cell.alignment = {
                horizontal: "center",
                vertical: "middle",
                wrapText: true,
            }
            cell.border = {
                top: { style: "thin", color: { argb: "FFCCCCCC" } },
                bottom: { style: "thin", color: { argb: "FFCCCCCC" } },
                left: { style: "thin", color: { argb: "FFCCCCCC" } },
                right: { style: "thin", color: { argb: "FFCCCCCC" } },
            }
        })

        // Répéter les en-têtes sur chaque page
        // sheet.pageSetup.printTitlesRow = "1:2"

        // ==================== DONNÉES ====================
        const sorted = [...products].sort((a, b) => a.productId - b.productId)

        sorted.forEach((p, index) => {
            const nom = [p.categorie, p.details, p.couleur]
                .filter(Boolean)
                .join(" ")
                .trim()

            const prixAriary = p.prixVenteAr || 0
            const prixFmg = prixAriary * 5

            const row = sheet.addRow({
                n: index + 1,
                ref: p.ref,
                nom,
                fmg: prixFmg > 0 ? prixFmg : "",
                ariary: prixAriary > 0 ? prixAriary : "",
            })

            row.height = 22

            row.eachCell((cell, colNumber) => {
                cell.font = { name: "Calibri", size: 12 }
                cell.border = {
                    top: { style: "thin", color: { argb: "FFBDBDBD" } },
                    bottom: { style: "thin", color: { argb: "FFBDBDBD" } },
                    left: { style: "thin", color: { argb: "FFBDBDBD" } },
                    right: { style: "thin", color: { argb: "FFBDBDBD" } },
                }

                if (colNumber === 1 || colNumber === 2) {
                    cell.alignment = { horizontal: "center", vertical: "middle" }
                } else if (colNumber === 3) {
                    cell.alignment = { horizontal: "left", vertical: "middle" }
                } else {
                    cell.alignment = { horizontal: "right", vertical: "middle" }
                    cell.numFmt = "#,##0"
                }

                // Zébrage
                if (index % 2 === 1) {
                    cell.fill = {
                        type: "pattern",
                        pattern: "solid",
                        fgColor: { argb: "FFE3F2FD" },
                    }
                }
            })
        })

        // ==================== GÉNÉRATION ====================
        const buffer = await workbook.xlsx.writeBuffer()
        const blob = new Blob([buffer], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        })

        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url

        const safeTitle = title
            .trim()
            .replace(/[^\w\s-]/g, "")
            .replace(/\s+/g, "_")
            .slice(0, 40)

        a.download = `${safeTitle || "export"}_${new Date().toISOString().slice(0, 10)}.xlsx`
        a.click()
        URL.revokeObjectURL(url)

        toast.success("Fichier Excel généré avec succès")
    }, [products, title, headerColor])

    return (
        <div className="min-h-screen bg-muted/30 flex items-center justify-center p-6">
            <Card className="w-full max-w-xl">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <FileSpreadsheet className="size-5" />
                        Export Excel – Impression A4
                    </CardTitle>
                    <CardDescription>
                        Choisissez le titre et la couleur d’en-tête, puis générez un Excel
                        optimisé pour l’impression.
                    </CardDescription>
                </CardHeader>

                <CardContent className="space-y-6">
                    {/* Upload */}
                    <div className="space-y-2">
                        <Label>1. Fichier JSON</Label>
                        <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                            <div className="flex flex-col items-center justify-center pt-4 pb-4">
                                <Upload className="size-8 mb-2 text-muted-foreground" />
                                <p className="text-sm text-muted-foreground">
                                    {fileName ? (
                                        <span className="font-medium text-foreground">{fileName}</span>
                                    ) : (
                                        "Cliquez pour sélectionner un fichier .json"
                                    )}
                                </p>
                                {products.length > 0 && (
                                    <p className="text-xs text-muted-foreground mt-1">
                                        {products.length} produit(s) chargé(s)
                                    </p>
                                )}
                            </div>
                            <input
                                type="file"
                                accept=".json,application/json"
                                onChange={handleFileChange}
                                className="hidden"
                            />
                        </label>
                    </div>

                    {/* Titre */}
                    <div className="space-y-2">
                        <Label htmlFor="title">2. Titre du document</Label>
                        <Input
                            id="title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Ex: PRIX AUTO, Prix Roulement..."
                        />
                    </div>

                    {/* Couleur d'en-tête */}
                    <div className="space-y-2">
                        <Label htmlFor="headerColor">3. Couleur de l’en-tête</Label>
                        <div className="flex items-center gap-3">
                            <input
                                id="headerColor"
                                type="color"
                                value={headerColor}
                                onChange={(e) => setHeaderColor(e.target.value)}
                                className="w-12 h-10 rounded cursor-pointer border"
                            />
                            <span className="text-sm text-muted-foreground">{headerColor}</span>
                        </div>
                    </div>

                    {/* Petit aperçu */}
                    <div className="rounded-lg border overflow-hidden text-xs">
                        <div
                            className="text-white font-bold text-center py-2"
                            style={{ backgroundColor: headerColor }}
                        >
                            {title || "TITRE"}
                        </div>
                        <div
                            className="grid grid-cols-5 text-white font-semibold text-center"
                            style={{ backgroundColor: headerColor }}
                        >
                            <div className="py-1.5 border-r border-white/20">n°</div>
                            <div className="py-1.5 border-r border-white/20">Réf</div>
                            <div className="py-1.5 border-r border-white/20">NOM DE L'ÉLÉMENT</div>
                            <div className="py-1.5 border-r border-white/20">PRIX en Fmg</div>
                            <div className="py-1.5">PRIX en Ariary</div>
                        </div>
                        <div className="grid grid-cols-5 text-center bg-white">
                            <div className="py-1 border-r">1</div>
                            <div className="py-1 border-r">AU1</div>
                            <div className="py-1 border-r text-left pl-2">Balanceur 312</div>
                            <div className="py-1 border-r text-right pr-2">250 000</div>
                            <div className="py-1 text-right pr-2">50 000</div>
                        </div>
                        <div className="grid grid-cols-5 text-center bg-[#E3F2FD]">
                            <div className="py-1 border-r">2</div>
                            <div className="py-1 border-r">AU2</div>
                            <div className="py-1 border-r text-left pl-2">Biellette Stabilisateur</div>
                            <div className="py-1 border-r text-right pr-2">225 000</div>
                            <div className="py-1 text-right pr-2">45 000</div>
                        </div>
                    </div>
                </CardContent>

                <CardFooter>
                    <Button
                        className="w-full"
                        size="lg"
                        onClick={handleExport}
                        disabled={products.length === 0}
                    >
                        <Download className="size-4 mr-2" />
                        Générer Excel (A4)
                    </Button>
                </CardFooter>
            </Card>
        </div>
    )
}
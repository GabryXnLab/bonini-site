// CV pubblico: dati da contenuti/cv.<lingua>.json (typst compile --input dati=<json> --input lingua=en|it).
#let cv = json(sys.inputs.dati)
#let it = cv.lingua == "it"
#let etichette = if it {
  (competenze: "Competenze", progetti: "Progetti", esperienze: "Esperienze", istruzione: "Istruzione", lingue: "Lingue")
} else {
  (competenze: "Skills", progetti: "Projects", esperienze: "Experience", istruzione: "Education", lingue: "Languages")
}
#set document(title: "CV — " + cv.nome, author: cv.nome)
#set page(paper: "a4", margin: (x: 1.8cm, y: 1.6cm))
#set text(lang: cv.lingua, size: 9.5pt, font: ("Liberation Sans", "DejaVu Sans"))
#set par(leading: 0.55em)
#set list(spacing: 0.45em)
#let titolo(t) = block(above: 1.1em, below: 0.5em, sticky: true)[#text(weight: "bold", size: 11pt)[#t] \ #v(-0.5em) #line(length: 100%, stroke: 0.5pt)]
#let voci(v) = for e in v {
  block(above: 0.8em, breakable: false)[
    #text(weight: "bold")[#e.titolo] #if "dettaglio" in e [ #h(1fr) #e.dettaglio]
    #if "punti" in e { list(..e.punti) }
    #if "note" in e [ #text(style: "italic")[#e.note] ]
  ]
}
#text(size: 18pt, weight: "bold")[#cv.nome] \
#cv.zona · #link("mailto:" + cv.email)[#cv.email] · #link(cv.sito)[#cv.sito] · #link(cv.github)[#cv.github]
#v(0.6em)
#cv.sintesi
#titolo(etichette.competenze)
#for c in cv.competenze [*#c.area.* #c.testo \ ]
#titolo(etichette.progetti)
#voci(cv.progetti)
#titolo(etichette.esperienze)
#voci(cv.esperienze)
#titolo(etichette.istruzione)
#voci(cv.istruzione)
#titolo(etichette.lingue)
#cv.lingue

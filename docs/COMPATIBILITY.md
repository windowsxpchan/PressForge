# What works with .pub files

Also on this page: [printing](#printing), [CMYK](#cmyk), [mail merge](#mail-merge), [PDF files](#pdf-files), [Illustrator files](#illustrator-files), [slideshows](#slideshows), [tracing](#tracing), [charts, QR codes and barcodes](#charts-qr-codes-and-barcodes), [converting many files](#converting-many-files), [comments](#comments), [text styles](#text-styles), [picture descriptions](#picture-descriptions), [other sizes](#other-sizes) and [photos](#photos).

Microsoft never published the .pub format. PressForge builds on the reverse-engineered work in libmspub, plus what was learned here from sample files. It is not a complete match for Publisher.

It was tested on 22 real sample files from Apache POI. Changed files were read back and checked by PressForge. Files made from every template, apart from the slideshows, were also opened in Microsoft Publisher 2010, and their first pages were compared with PressForge's own. About 250 changed copies of the real samples from Publisher 2002 and later (text edited or restyled, objects, tables and pages added or deleted) were opened there too. Changed copies of Publisher 98 and 2000 files were not. Other Publisher versions have not been tried, so keep your originals.

## Opening

| Publisher version | Opens | Edits can go back into a .pub |
|---|---|---|
| 2002 to 2016 (2019 and 2021 should use the same kind of file, but were not tried) | Text, styles, pictures, shapes, tables, WordArt, groups, linked boxes, master pages | Yes, including new objects, pages and pictures |
| 98 and 2000 | Same, with simpler styling | Text and positions |
| 97 | Text and basic layout | No |

How it was checked in Publisher 2016: 313 PressForge designs and 21 changed copies of real files opened, with no text cut off in the designs. Publisher 2016 then saved 22 real files and 9 new ones, and PressForge opened them all.

Known differences:

- Publisher has its own line height for many fonts, such as Arial, Georgia and Segoe UI. PressForge converts the line spacing when it opens and saves a `.pub`, so the lines stand about equally far apart in both programs, and the number under **Spacing** differs from Publisher's. The heights of about 240 Windows and Office fonts were measured in Publisher 2016. Other fonts use their own line height. In `.pub` files saved up to version 0.16.2, Publisher still shows the older, usually tighter spacing until you save them again from the design.
- Text in a `.pub` saved by version 0.16.0 to 0.16.2 may skip past a text box or picture that overlaps it, and pictures with text around them may cover the text instead. Save it again from the design to correct that.
- Slanted shadows and wide letter spacing in WordArt are not shown. The cloud balloon has evener puffs.
- Straight and arched WordArt was matched against Publisher 2010. Other text shapes use PressForge's own curves and can differ a little. A few rare shapes (the ring, button and double-pinch ones) use a similar shape.
- TIFF and Mac PICT pictures are not shown.
- Fonts that are not installed are replaced, so lines can break in other places. PressForge names the missing fonts.
- Mail merge fields from Publisher itself, forms, hyphenation settings and BorderArt are not supported.

## Saving

"Save" writes a `.pforge` file: a ZIP with JSON, the pictures, the version history and the untouched original .pub. Everything is kept, including pictures in the media gallery that are not on a page. A gallery holds up to 1 GB.

## Nextcloud

PressForge signs in with Nextcloud's own sign-in for programs (Login Flow v2) and reaches your files over WebDAV. It was tested against a stand-in server that follows the documented behaviour, not yet against every Nextcloud version.

- Designs are saved there as `.pforge`. `.pub` and `.ai` files can be opened from there, but a changed `.pub` is saved on the computer. PDFs are opened from the computer only.
- If a file changed on the server since you opened it, PressForge asks before replacing it. In a shared design it brings both versions together instead.
- The app password is locked with your Windows account. Signing out removes it here and on the server.
- Addresses without encryption (http) only work inside a home or office network. Files are sent in one piece, so a server with a low upload limit refuses large designs.

### Working together

Open a design that is shared on Nextcloud, or share it with **Work together**, and changes travel by themselves. PressForge looks for other people's changes every 4 seconds and sends yours about a second after you make them, plus the time the upload takes.

- Changes to different things, and to different paragraphs of the same text, are both kept. If two people change the very same thing at the same moment, one of the two versions stays, and everyone sees the same one.
- Nothing changes while you type in a text or drag something. The others' changes arrive as soon as you stop.
- Undo takes back your own changes only.
- Without a connection you can carry on. Your changes are sent once it is back.
- There are no live cursors. That would need an app installed on the server.
- To see who has a design open, PressForge keeps a small empty hidden file per person beside it (`.pf-…`). That only works in a shared folder. With a single shared file you see others once they change something. The hidden files stay in the folder and can be deleted.
- It was tested with two windows on the stand-in server, not yet on a real one.

## Fonts

Google Fonts are fetched only when you open that tab or pick one of its fonts, and Google then sees your internet address, as with any website. A font you use is kept on the computer and inside the `.pforge` file. A `.pub` holds only its name, so Publisher shows another font unless that one is installed in Windows.

"Save as .pub" works for files from Publisher 2002 and later, and for designs started in PressForge. It writes real Publisher records and leaves everything you did not change as it was:

- new, changed and deleted text boxes, shapes, lines, pictures, tables (with their lines and cell colours), groups and WordArt (with its shape, fill, outline and shadow)
- WordArt styles made of several layers, such as neon and glitch, as a group of plain WordArt
- new, deleted and reordered pages, master pages and the page size
- stacking order, linked text boxes, rotation, fills, gradients, lines, shadows and cropping
- text styles, any font, bullets, numbering, line spacing and letter spacing

After writing, PressForge opens the new file again and compares every page, object, position and word. If anything differs, nothing is saved.

What a .pub does not get yet. The save window lists each case before you save:

- the numbers behind a chart and the contents of a QR code. Both arrive as ordinary shapes, look the same and still scan, but only `.pforge` keeps them editable
- hyperlinks in new text (the words stay)
- pictures in the media gallery that are not on any page
- transparency of a whole object, soft shadow edges and picture effects
- hidden layers (they become visible), highlighting and strikethrough
- outlines with more than 65,535 points lose their finest detail
- SVG and WebP pictures are saved as PNG, and page backgrounds as a rectangle at the back
- the mail merge list (the fields stay in the text as written) and the size of the bleed
- exact CMYK inks and spot colours. Publisher gets the matching screen colours
- slide changes, animations, timing and notes of a slideshow. The slides themselves are saved as pages
- an infinite canvas cannot be saved as .pub, because Publisher pages have a size

Things Publisher itself does differently:

- it may hyphenate words in new text boxes
- it hides lines of text that do not fit their box
- it draws nothing for a table whose columns are narrower than it allows (seen with 20 columns of about 11 pt)

For files from Publisher 98 and 2000, only text and positions can be saved. Files from Publisher 97 can only be opened.

## Exporting

PDF (real text and vectors), PNG and JPG up to 300 dpi, SVG (best in browsers) and PowerPoint (simplified effects). Outlines can be saved as SVG or DXF from the right-click menu. An infinite canvas can export everything, the selected area or what is on screen.

## Charts, QR codes and barcodes

- A chart holds up to 40 rows and 8 series. A pie or ring shows the first series.
- Double-click a chart or code to change it. After **Ungroup** it is only shapes and words.
- Charts opened from PowerPoint files are shapes, not PressForge charts, so their numbers cannot be edited.
- QR codes were read back by a separate decoder and by an independent online reader, also from a page drawn by Publisher 2010. Scan yours with a phone before you print many, above all with your own colours or the dotted style.

- Barcodes come as EAN-13, UPC-A, EAN-8, ISBN, ITF-14 and Code 128 (letters without accents, digits and signs). The bars were checked against the published patterns and read back from the drawn page, and Publisher 2010 draws them the same. They have not been tried with a shop scanner, so scan a printed copy before you print many. Numbers for goods sold in shops come from GS1.
- In a `.pub` or `.pptx`, codes and charts are ordinary shapes with a description.

## Converting many files

- It opens everything PressForge can open, one file after the other, and saves copies in a folder named "Converted", or one you choose. Folders inside the chosen one keep their names. A file that is already there is never replaced: the new one gets a number.
- Files that are locked with a password are skipped and named in the list. Open those by themselves.
- A converted file has the same limits as opening and saving it by hand. Look at a few before you put the old ones away.
- In the web version you get one ZIP file, and the pages of a PDF are pictures. The Windows program keeps text and shapes.

## Comments

- They are kept in the `.pforge` file. They never show in print, in exports or in a `.pub`, and undo leaves them alone.
- In a design shared on Nextcloud, comments and answers travel with the other changes, usually within several seconds. PressForge's comments are its own: they do not appear in Nextcloud's comments list.
- Your name comes from your Nextcloud account. Without one you type it once.

## Text styles

- A style holds the font, size, colour, bold, italic, underline, letter spacing, alignment and line spacing. Words you changed by hand keep their change.
- Styles are kept in the `.pforge` file. A `.pub` or `.pptx` keeps the look, not the style names, and Publisher's own styles arrive as plain looks.

## Picture descriptions

- They are written to and read from `.pub` and `.pptx` files, and were checked in Publisher 2010 and PowerPoint 2010. PDFs made by the Windows program are tagged with them, also in CMYK.
- A picture can be marked as decoration. Newer PowerPoint versions know that mark. A `.pub` has no place for it.
- QR codes, barcodes, charts and WordArt describe themselves. A tagged PDF helps screen readers, but it has not been checked against the PDF/UA standard.

## Other sizes

**Make other sizes** keeps your design and makes copies. Things that fill the page stretch, pictures are trimmed instead of squeezed, and words keep their proportions. Very different shapes, such as a poster made into a web banner, are split into two halves. Look at each result: crowded designs may need a few things moved.

## Photos

| Library | What to know |
|---|---|
| Wikimedia Commons | Searched by topic, because its own search often refuses programs. Simple words work best |
| StockSnap and Openverse | Reached through Openverse, which allows about 10 searches a day without an account. StockSnap photos come 960 pixels wide |
| Nature and Space | iNaturalist and NASA |
| Pexels | Needs your own free key. Windows encrypts it on your computer. This library has not been tried with a real key yet |

Licences differ, and many ask you to name the maker. Media, Picture credits lists what you used. Unsplash is not included: its rules do not fit an open source program that keeps photos inside your files.

## Printing

The Export and Print windows can put pages on paper in three ways, and a small drawing shows the result first.

- **One page on each sheet**, with bleed and crop marks if you want them. The PDF also notes the finished size and the bleed (TrimBox and BleedBox), where printing companies look for them.
- **A booklet to fold**, on A4, Letter, A3, Tabloid, Legal, SRA3 or a sheet exactly as large as two pages. Every page comes once, in folding order, with blank pages where the number does not divide by four. All sheets go into one stack, and pages are not moved to make up for the thickness of a thick stack.
- **Several on a sheet**, such as cards or labels. Backs are mirrored so they lie behind their fronts. Five Avery sheets are built in: 5160, 5163, L7160, L7159 and L7163. They have not been checked against real label sheets, so print one on plain paper first and hold it against yours.

Bleed is set in the Design panel. Plain rectangles and pictures that stop at the page edge can be extended with one click. Rounded shapes, groups, tables and turned things have to be pulled out by hand. PNG pictures can include the bleed too.

What is limited:

- The PDFs were checked by reading them back and looking at them. The **Print** button has not been tried on real paper yet, so make a test print first, above all for printing on both sides.
- PDFs use screen colours (RGB) unless you choose CMYK. See below.
- Without the PressForge program, inside another web page, your browser's own print window decides about paper size and both sides.

## CMYK

Choose **Print (CMYK)** under Design, Colour mode. Settings, Canvas has a switch that starts every new design this way.

- **Mixing.** The colour window gets a slider for each ink, and warns above 300% ink in total. The mix you set is written into the PDF exactly as it is.
- **Seeing it.** The canvas shows roughly how the colours will print. How close that is depends on your screen, so it does not replace a proof from the printing company. You can switch it off.
- **Press profile.** Colours and pictures without a mix of their own are converted with an ICC profile. Windows brings one for American web presses (SWOP), which is the standard here. If Adobe programs are installed, their profiles are in the list too. Printing companies in Europe often want a FOGRA profile: load the `.icc` or `.icm` file they give you. The profile stays on your computer and goes into the PDF, but not into the `.pforge` file.
- **Spot colours.** Add an ink of its own by name, such as a Pantone colour or gold, under Design or in the colour window. It can be used in lighter tints, and each name becomes a plate of its own in the PDF. When you export, you can also have them mixed from CMYK.
- **The PDF.** Shapes, text, gradients and pictures are all written as inks. Greys use black ink only, and so does dark text unless you switch that off. Colours beyond what inks can do, such as neon green, come out duller.

What is limited:

- The PDFs were checked by reading them back and comparing them on screen, not in a print shop. They are not certified as PDF/X, so ask for a proof before a large print run.
- Transparency stays in the file and is not flattened. Overprint and trapping are left to the printing company.
- The **Print** button sends screen colours, because printer drivers expect them. PNG, JPG, SVG and PowerPoint use screen colours too.
- Spot colours work for shapes, lines, text and tables. In gradients, shadows and pictures they are mixed from the four standard inks. There is no Pantone library, because Pantone sells it: type the name of the ink from your colour guide. The plates were checked by reading the PDFs back, not on a press.
- Things copied into another design keep their screen colour, but not their exact mix.
- CMYK PDFs need the PressForge program and cannot be made inside another web page.

## Mail merge

A list can come from Excel (`.xlsx`), a text file with commas, semicolons or tabs, or from typing. The first row names the columns. Write a field as `«Name»` or `{{Name}}`, or click it in the panel.

- Fields work in text boxes, tables, WordArt and master pages, but not in notes or links. A line that ends up empty, such as a missing second address line, is left out.
- A list holds up to 5,000 entries and 100 columns. One export makes up to 3,000 pages, and a new design with a page for each entry up to 500.
- A picture can change with every entry. Add the pictures, select one on the page and choose the column that holds the file names, such as `anna.jpg`. The box keeps its size, and the sides that stick out are trimmed. An entry without its picture gets none, and the panel names the missing files. The pictures are kept inside the `.pforge` file.
- There are no conditions or calculations.
- Dates and numbers are written the way Excel shows them as far as possible, in the style of your Windows region. Older `.xls` files and locked workbooks have to be saved as `.xlsx` or `.csv` first.
- The list is kept inside the `.pforge` file, so everyone who gets the file can read it. Undo does not cover changes to the list.

## Find and replace

It looks through all pages, master pages, table cells, WordArt and notes, and through text that runs across several boxes. New words take the style of the ones they replace. Things that are locked are found but not changed, and hidden ones are skipped. A search stays within one paragraph.

The `*?` button switches on wildcards: `?` stands for one character and `*` for any number of them, so `c?t` finds cat and cut, and `inv*` finds invoice and invite. Put a backslash before one to search for the sign itself. In the replacement, `\1` puts back what the first wildcard found, and `\2` what the second one found.

## Slideshows

The slides, with their changes, animations, timing and notes, are kept in the `.pforge` file. A `.pub` keeps only the pages.

- There are seven slide changes and five animations. An animation belongs to a whole item, so a text box appears all at once and a group appears as one.
- Slides can move on by themselves after 3 seconds to a minute, start again after the last one, or be left out of the show.
- With a second screen, the slides fill that screen and yours shows the notes. This needs the PressForge program, not the editor inside another web page.
- An infinite canvas has no slides, so it cannot be presented.

"Export" makes a `.pptx` file that carries the slide changes, animations, timing, notes, left-out slides and looping. One deck in each of the 40 template looks was opened in PowerPoint 2010. Every slide was compared with PressForge's own picture and looked nearly the same, with small differences in line spacing. One deck with every slide change, animations, timing, notes, a left-out slide and looping kept all of them. Newer versions of PowerPoint were not tried, so look through your slides there before you present. See also [PowerPoint files](#powerpoint-files).

## PowerPoint files

PressForge opens `.pptx`, `.pptm`, `.potx`, `.ppsx`, and the older `.ppt`, `.pot` and `.pps` from PowerPoint 97 on. Your file stays as it is: save the design as `.pforge`, or export a new `.pptx`. PressForge does not save `.ppt`.

- **What you can change:** words with their fonts, colours, lists and links, shapes, pictures, tables, groups, backgrounds, notes, slide changes, timing and the animations that make things appear. Slide layouts become masters.
- **Locked files:** you type the password. What you save afterwards has no password.
- **Charts and SmartArt** become groups of shapes and words. You can change how they look, but the numbers behind a chart are gone. In a `.ppt`, PowerPoint often stores them as a picture, and then they stay one.
- **Left out:** videos and sounds (their picture stays), macros, comments, and animations that move, stress or remove something.
- **Drawn more simply:** 3D effects, bevels, reflections, glows and pictures in perspective. SmartArt without a saved picture is arranged again. Slide changes and animations that PressForge does not have become the nearest one it has.

In PowerPoint 2016, one deck in each of the 40 looks opened with its notes, slide changes and animations, and so did a deck with 144 shapes. 10 of them, saved there as `.pptx` and `.ppt`, opened in PressForge again. Up to version 0.16.1, circles and ovals were missing in PowerPoint 2016, and shapes of several parts had gaps. Export such a slideshow again.

How it was checked: 10 PowerPoint 2010 templates, saved as both `.pptx` and `.ppt`, one deck with nearly every shape, table and text setting, and 40 decks that PressForge exported were compared slide by slide with PowerPoint 2010's own pictures. On a typical slide about 2% of the dots differ, mostly at the edges of letters. All those files were saved by PowerPoint 2010 or PressForge, except for two older `.ppt` files. Files from newer versions should open, but none were tried. The templates and the test deck were also exported from PressForge again, and PowerPoint 2010 opened all of them.

## Tracing

Trace finds shapes in a picture by dark parts, light parts, one colour, the see-through edge or the main subject. It all runs on your own computer.

- It suits logos, drawings and pictures with clear edges. For a photo, try the main subject option.
- Each trace gives plain outlines in one colour. A picture with several colours needs one trace for each.
- Large pictures are made smaller before tracing, to 1,200 dots on the longest side, so very fine detail can be lost.

## PDF files

PressForge opens a PDF as a new design. It never changes the PDF itself. Save the design as `.pforge`, or export it as a new PDF.

What arrives as something you can change:

- words as text boxes, with lines that belong together joined into running text, and web and email links kept
- shapes, lines and pictures
- scanned pages as pictures, including the kind fax machines make (CCITT). The words in a scan are part of the picture, so they cannot be changed

A locked PDF opens once you type its password. The password is only used to open the file on this computer, and the design you save has no password. If the maker asked for the PDF not to be changed, PressForge says so. For a PDF with more than 40 pages, you can choose which ones to open.

What is different:

- all pages get the size of the largest one
- fonts that are not installed are replaced with similar ones, so lines can break in other places
- complicated masks and repeating patterns become pictures
- blend modes, see-through masks and gradient meshes are left out
- scans stored as JPEG 2000 or JBIG2 cannot be shown

PressForge tells you which of these happened when it opens the file.

What does not open: PDFs locked with a certificate or a rights service.

## Illustrator files

Illustrator normally saves a PDF copy of the drawing inside each `.ai` file. PressForge reads that copy. It was tested on six public logo files saved by Illustrator, and on a test page with text, gradients and pictures, compared side by side with a PDF viewer.

What arrives as something you can change:

- shapes and lines, with their colours, see-through parts, dashes and most gradients
- words as text boxes, with lines that belong together joined. Words that were turned into outlines in Illustrator stay shapes
- pictures, with simple crops
- artboards as pages, and Illustrator's layers as named groups. Layers that were switched off are left out

What is different:

- all pages get the size of the largest artboard
- complicated masks and repeating patterns become pictures
- blend modes, see-through masks and gradient meshes are left out. PressForge says so when it opens such a file
- a file made mostly with CMYK opens in CMYK mode and keeps the exact inks of its shapes and text. CMYK pictures and spot colours from such files become screen colours, so shades can differ a little
- Illustrator's own live effects, symbols and brushes arrive as plain shapes

What does not open: files saved without "Create PDF Compatible File", files from before Illustrator 9, and files locked with a certificate. PressForge explains why. For a file with a password, it asks you to type it.

PressForge cannot save `.ai` files. Save the design as `.pforge`, or export it as PDF, which Illustrator can open.

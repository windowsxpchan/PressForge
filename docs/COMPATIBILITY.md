# What works with .pub files

Also on this page: [PDF files](#pdf-files), [Illustrator files](#illustrator-files), [slideshows](#slideshows) and [tracing](#tracing).

Microsoft never published the .pub format. PressForge builds on the reverse-engineered work in libmspub, plus what was learned here from sample files. It is not a complete match for Publisher.

It was tested on 22 real sample files from Apache POI. Changed files were read back and checked by PressForge. Files made from every template, apart from the slideshows, were also opened in Microsoft Publisher 2010, and their first pages were compared with PressForge's own. About 250 changed copies of the real samples from Publisher 2002 and later (text edited or restyled, objects, tables and pages added or deleted) were opened there too. Changed copies of Publisher 98 and 2000 files were not. Other Publisher versions have not been tried, so keep your originals.

## Opening

| Publisher version | Opens | Edits can go back into a .pub |
|---|---|---|
| 2002 to 2010 (later versions use the same kind of file, but none were in the samples) | Text, styles, pictures, shapes, tables, WordArt, groups, linked boxes, master pages | Yes, including new objects, pages and pictures |
| 98 and 2000 | Same, with simpler styling | Text and positions |
| 97 | Text and basic layout | No |

Known differences:

- Straight and arched WordArt was matched against Publisher 2010. Other text shapes use PressForge's own curves and can differ a little. A few rare shapes (the ring, button and double-pinch ones) use a similar shape.
- TIFF and Mac PICT pictures are not shown.
- Fonts that are not installed are replaced, so lines can break in other places. PressForge names the missing fonts.
- Mail merge fields, forms, hyphenation settings and BorderArt are not supported.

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

- hyperlinks in new text (the words stay)
- pictures in the media gallery that are not on any page
- transparency of a whole object, soft shadow edges and picture effects
- hidden layers (they become visible), highlighting and strikethrough
- outlines with more than 65,535 points lose their finest detail
- SVG and WebP pictures are saved as PNG, and page backgrounds as a rectangle at the back
- slide changes, animations, timing and notes of a slideshow. The slides themselves are saved as pages
- an infinite canvas cannot be saved as .pub, because Publisher pages have a size

Things Publisher itself does differently:

- it may hyphenate words in new text boxes
- it hides lines of text that do not fit their box
- it draws nothing for a table whose columns are narrower than it allows (seen with 20 columns of about 11 pt)

For files from Publisher 98 and 2000, only text and positions can be saved. Files from Publisher 97 can only be opened.

## Exporting

PDF (real text and vectors), PNG up to 300 dpi, SVG (best in browsers) and PowerPoint (simplified effects). Outlines can be saved as SVG or DXF from the right-click menu. An infinite canvas can export everything, the selected area or what is on screen.

## Not in PressForge yet

Find and replace, mail merge, CMYK or spot colours, bleed and crop marks.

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
- printing inks (CMYK and spot colours) become screen colours, so shades can differ a little
- Illustrator's own live effects, symbols and brushes arrive as plain shapes

What does not open: files saved without "Create PDF Compatible File", files from before Illustrator 9, and files locked with a certificate. PressForge explains why. For a file with a password, it asks you to type it.

PressForge cannot save `.ai` files. Save the design as `.pforge`, or export it as PDF, which Illustrator can open.

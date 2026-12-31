# Palettes

177 palettes in 12 groups. Saved projects know a palette by its number, so new ones go at the end of the list and none is moved or taken out.

| Numbers | Where | What |
|---|---|---|
| 0 to 45 | `mesh/palettes.blood` | the first ones |
| 46 to 77 | `mesh/palettes_machines.blood` | old machines |
| 78 to 176 | `mesh/palettes_ours.blood` | more of our own |

`palette_groups()` lists the groups, `palette_group(i)` says which one a palette is in. A new palette goes at the end of `PAL_OURS` with its ramps at the end of `pal_our_ramps`.

## Our own

Each one is a few ramps from dark to light. A ramp (`pal_r`) has a hue, how colorful it is, how far the hue turns, a darkest and a lightest color, and a count. Dark ends turn toward blue violet and light ends toward warm yellow, as in daylight. All of it is worked out in OKLCH, where equal steps look equal. No color was taken from another palette. Two colors in one palette are never the same.

The four in the group Old machines without a name of a machine (Green, Gray and Lit handheld, Red eyepiece) are our own shades too. They only copy the idea of four shades on a small screen.

## Old machines

No palette file was copied. Each is worked out in code from the facts below. Where the machine shows the same color under two numbers, the list has it once.

TV colors go from brightness Y and the color signal to red, green and blue the usual way: R = Y + 1.14 V, B = Y + 2.032 U, and G from what is left. What a screen can't show is cut off. How strong the color is depends on the TV, so where it is our choice, the table says so.

| Palette | Facts | Worked out |
|---|---|---|
| Commodore 64 | brightness and phase of each color: [VIC-II](https://en.wikipedia.org/wiki/MOS_Technology_VIC-II) | brightness in 32nds, phase in steps of 22.5 degrees. Color strength 0.15 is ours |
| Commodore VIC-20 | [VIC](https://en.wikipedia.org/wiki/MOS_Technology_VIC) | the same, brightness in quarters. Color strength 0.19 is ours |
| Commodore Plus/4 | [TED](https://en.wikipedia.org/wiki/MOS_Technology_TED) | 15 hues and gray, 8 brightnesses, and black. Two of the 121 come out the same. Color strength 0.13 is ours |
| NES | measured voltages, 12 phases, phase of the burst: [NTSC video](https://nesdev.org/wiki/NTSC_video) | our own decoder: 12 samples of the square wave of each number, measured against the burst. 3/4 of the color is ours. 54 differ |
| Atari 2600 | gold is in phase with the burst, 15 hues, 8 brightnesses: [Stella guide](https://arcade-museum.com/manuals-console-videogames/2600_stella.pdf). The step is between 25.7 and 26.7 degrees: [Gopher2600](https://jetsetilly.github.io/Gopher2600-Blog/posts/the-ntsc-colour-problem) | NTSC model, 26.2 degrees a hue, even steps of brightness. Color strength 0.2 is ours |
| MSX and ColecoVision | Y, R-Y and B-Y in the TMS9918A data sheet: [table](https://unige.ch/medecine/nouspikel/ti99/tms9918a.htm). [Measured](https://www.smspower.org/forums/16515-TMS9929AVideoOutputLevels) values agree | R = Y + (R-Y), B = Y + (B-Y), with 0.47 as no color |
| Apple II, Apple II high-res | four dots to a wave of the color signal, and where each dot stands: [YIQ table](https://en.wikipedia.org/wiki/List_of_8-bit_computer_hardware_graphics), [colors](https://mrob.com/pub/xapple2/colors.html) | a quarter of white for each dot, and the first wave of its pulse for the color. High-res has 6 of them |
| TRS-80 Color | the MC6847's levels: [Motorola 6847](https://en.wikipedia.org/wiki/Motorola_6847). Its table has yellow, blue, red and buff upside down. [Measured](https://ocw.mit.edu/courses/6-111-introductory-digital-systems-laboratory-fall-2002/675f3cedecc22182d75dddeeda129c84_videocont.pdf) values show which are bright | 0.72 V is black, 0.42 V white. Half a volt of color as 0.6 is ours |
| ZX Spectrum | one bit each, plain colors at 85% of the voltage: [graphic modes](https://en.wikipedia.org/wiki/ZX_Spectrum_graphic_modes) | 0, 0.85 or 1 |
| BBC Micro | one bit each: [8-bit computers](https://en.wikipedia.org/wiki/List_of_8-bit_computer_hardware_graphics) | 0 or 1. Teletext has the same 8 |
| CGA 16, CGA cyan and magenta, CGA cyan and red, CGA green and red | bits for red, green, blue and bright, and brown in place of dark yellow: [CGA](https://en.wikipedia.org/wiki/Color_Graphics_Adapter) | 2/3 for a color bit, 1/3 for bright. The sets of four: bright, dark, bright |
| EGA 64 | two bits each: [16-bit computers](https://en.wikipedia.org/wiki/List_of_16-bit_computer_color_palettes) | thirds |
| VGA 256 | 16 text colors, 16 grays, nine rings of 24 hues from five levels each: [vgapal](https://github.com/canidlogic/vgapal) | the rings are worked out from those levels, 0 to 63. 246 differ |
| Amstrad CPC | three levels each, the middle one half: [CPC palette](https://cpcwiki.eu/index.php/CPC_Palette) | 0, 1/2, 1 |
| Master System | two bits each. On the chip the first step of blue is at 1.2 where red and green have 1: [die and measurements](https://smspower.org/forums/18235-NotesMeasuresNonlinearBlueOnSegaMasterSystem1OtherFindingsByBfbiii) | thirds, but 0.4 for the first blue |
| MSX2 256 | three bits of green and red, two of blue: [MSX2 handbook](https://konamiman.github.io/MSX2-Technical-Handbook/md/Chapter4a.html) | even steps. We found no proof of how the chip spreads the four blues |
| SAM Coupe | two bits each and one that adds half a step to all: [technical manual](https://sam.speccy.cz/systech/sam-coupe_tech-man_v3-0.txt) | sevenths |
| Archimedes 256 | two high bits each, two low bits shared: [VIDC colors](https://lander.bbcelite.com/deep_dives/screen_memory_in_the_archimedes.html) | 15ths |
| Atari ST | three bits each. The 16 colors at the start, checked in [EmuTOS](https://github.com/emutos/emutos/blob/master/bios/screen.c) | sevenths |
| Macintosh 256 | six levels each, and the ten levels between them for red, green, blue and gray: [Color palette 8](https://belkadan.com/blog/2018/01/Color-Palette-8/) | fifths and 15ths |
| Windows 16 | off, 128 or 255, and grays of 128 and 192: [Windows XP console](https://en.wikipedia.org/wiki/ANSI_escape_code) | by bit |
| Terminal 240 | levels 0, 95, 135, 175, 215, 255, and grays from 8 by tens: [tmux](https://github.com/tmux/tmux/blob/master/colour.c) | xterm's numbers 16 to 255. The first 16 differ from terminal to terminal |
| PICO-8 | "The palette and font are both available under a CC-0 license.": [its maker's FAQ](https://www.lexaloffle.com/pico-8.php?page=faq) | the 16 colors as they are: [list](https://pico-8.fandom.com/wiki/Palette?oldid=2989) |
| Green, Blue-green, White, Warm white terminal | the phosphors P1, P31 and two kinds of P4, as CIE x and y: [RCA 1961](https://bitsavers.mirrorservice.org/components/rca/crt/TPM-1508A_RCA_Phosphors_Oct61.pdf) | 16 steps of brightness of that color, less colorful until a screen can show it |
| Amber terminal | P3 peaks at 602 nm and is down to a tenth at 504 and 700 nm: [phosphor tables](https://bunkerofdoom.com/tubes/crt/old%20and%20support/crt_phosphor_research_20091220.pdf) | a bell curve through those three points, seen through the CIE 1931 curves: x 0.529, y 0.458. The same sum for P1 gives 0.224, 0.707. RCA measured 0.218, 0.712 |

## Left out

- Mega Drive, 32X, PC Engine, Amiga, Game Gear and others: more than 256 colors, and no fixed set of their own.
- Amiga Workbench: no source we could read lists its default colors.
- Tandy Color Computer 3: the same 64 colors as EGA.
- Enterprise: the same bits as MSX2.
- Mattel Aquarius and Thomson: their sources tell too little about the lighter colors.

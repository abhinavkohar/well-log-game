# Pay zone

A browser game that teaches you to read a well log.

**[Play it here](https://abhinavkohar.github.io/well-log-game/)**, or read [the short guide to the four curves](https://abhinavkohar.github.io/blog/well-log-analysis-game/).

![A well log with four curves, beside the words Read a well log before your model does](https://abhinavkohar.github.io/blog/well-log-analysis-game/share.jpg)

## What you do

1. **Find the sand** with the gamma ray.
2. **Find the oil** with resistivity.
3. **Check for room** with density and neutron. Gas makes the two lines cross.
4. **Count the water** by matching a model to the log.
5. **Call wells.** You get three guns, and each one opens 10 feet of rock. A foot of oil or gas scores 1, and a foot of water costs 1. If the well is dry, you plug it.

Well 7 is the same well for everybody, so you can send a friend the link and compare scores.

## Who you play against

A neural network with 171 weights. Before each well it trains in your browser on the lessons and on the wells before that one. It reads one foot at a time, so it can't compare one sand with another.

| Well | What is new | The network's score |
|---|---|---|
| 1 | | 30 of 30 |
| 2 | Oil on top of water | 30 of 30 |
| 3 | Coal | 10 of 30 |
| 4 | A radioactive sand | 24 of 30 |
| 5 | Water three times as salty as the sea | 0 of 13, it plugs the well |
| 6 | Water with little salt, and no pay | -29, the right call was to plug it |

I picked the random seed on purpose: the later wells come out in a good mix, and the network stumbles in wells 3, 4 and 6. Over 200 other seeds it averaged 21 of 30 in well 3, 29 of 30 in well 4 and -14 in well 6. It scored 0 in well 5 each time.

Over the first 60 wells the network takes 1,174 of 1,423 points. A short script that follows the game's field notes takes 1,420. Both tests are in test.js.

## How the wells are made

Each well is 200 feet of invented rock. rock.js works out what four tools would read in it:

- **Gamma ray** rises with the share of shale.
- **Resistivity** follows [Archie's equation](https://doi.org/10.2118/942054-G) from 1942, with the Simandoux (1963) term for current that runs through shale. The cementation and saturation exponents are both 2.
- **Density and neutron** come from the mix of grain, clay and fluid, on a scale set for sandstone. The tools see the rock beside the hole, where drilling mud has pushed part of the oil or gas away.

Then it blurs each curve the way a tool does and adds noise. The salt in the water changes from well to well, and so do the readings of clean shale.

## What it leaves out

Damaged hole, invasion you can see on the log, limestone and dolomite, thin beds, and the arguments between analysts. Don't use it to pick a real well.

## Files

- index.html and style.css: the page and its text
- rock.js: the physics, the wells, the score and the network
- log.js: draws the log
- game.js: the lessons and the wells
- test.js: the checks
- LICENSE and CITATION.cff: the terms, and how to cite the game

There is nothing to install or build. Open index.html in a browser. To run the checks, and then the 200 other seeds:

    node test.js
    node test.js 200

The game keeps your scores in your own browser and sends nothing anywhere. The page loads one font from jsDelivr.

## Use it

You can teach with this game, copy it or change it, at school or at work, as long as you cite it. If you change it, say so. The terms are in the [CC BY 4.0 license](LICENSE).

To cite it:

> Kohar, A. (2026). *Pay zone: a game that teaches you to read a well log*. https://abhinavkohar.github.io/well-log-game/

For BibTeX, press "Cite this repository" at the top of the GitHub page.

© 2026 Abhinav Kohar

## Sources

- G. E. Archie, [The Electrical Resistivity Log as an Aid in Determining Some Reservoir Characteristics](https://doi.org/10.2118/942054-G), 1942
- John Doveton, [Geological Log Analysis](https://www.kgs.ku.edu/Publications/Bulletins/LA/index.html), Kansas Geological Survey
- Kansas Geological Survey, [Reading the Rocks from Wireline Logs](https://www.kgs.ku.edu/PRS/ReadRocks/portal.html), 2003. Its Oz machine was a game like this one, built as a Java applet.
- Oilfield Review, [Basic Well Log Interpretation](https://www.slb.com/resource-library/oilfield-review/defining-series/defining-log-interpretation), SLB

I work at SLB, which sells well logging. Views here are my own, not my employer's.

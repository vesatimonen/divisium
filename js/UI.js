/*****************************************************************************
 * Canvas element sizes
 *****************************************************************************/
const FRAME_MIN_WIDTH = 3;  /* Walls at smallest cell, CSS px */
const FRAME_MAX_WIDTH = 4;  /* Walls at biggest cell, CSS px */

/* Button border like dottium, its grid frame width */
const BUTTON_WIDTH = 0.04;  /* Part of dottium cell */
const BUTTON_CELLS = 8.65;  /* Dottium screen width in cells */
const BUTTON_MAX_WIDTH = 1.7; /* Max in CSS px, as dottium */

/* Thin dashed lines between cells, one device pixel wide, dash same as SVG print in parts of cell */
const GRID_DASH = [0.05, 0.15, 0.10, 0.15, 0.10, 0.15, 0.10, 0.15, 0.05, 0.0]; /* Half dash at corners */

/* Title, buttons, info and instructions grow with board */
const ELEMENT_SCALE_BASE_CELL = 47;  /* Cell size where scale is 1, same screen as dottium 50 */
const ELEMENT_SCALE_MAX       = 1.3; /* Biggest scale */

/*****************************************************************************
 * Canvas colors
 *****************************************************************************/
/* Dark color for walls, grid and text */
const INK_COLOR = "#1C2B3A";

/*****************************************************************************
 * Redraw buttons
 *****************************************************************************/
function uiButtonsRedraw(game) {
    /* Disabled when nothing to undo, or input blocked */
    if (game.undoable() && !uiInputBlocked()) {
        elements.buttonUndo.disabled    = false;
        elements.buttonRestart.disabled = false;
    } else {
        elements.buttonUndo.disabled    = true;
        elements.buttonRestart.disabled = true;
    }
}

/*****************************************************************************
 * Redraw level elements
 *****************************************************************************/
function uiInfoRedraw(game) {
    /* One challenge, like a manual link, needs no level info */
    if (options.challenges.length <= 1) {
        elements.info.textContent = "";
        return;
    }

    const text = (game.level + 1) + "/" + options.challenges.length;

    /* Clickable < and > around level */
    elements.info.replaceChildren(
        uiLevelArrow("<", -1, game.level > 0),
        document.createTextNode(text),
        uiLevelArrow(">", 1, uiLevelNextOpen(game.level)));
}

/* Next level open for >, solved before */
function uiLevelNextOpen(level) {
    return level + 1 < options.challenges.length && level + 1 <= options.reached;
}

/* Level arrow, gray when no level that way */
function uiLevelArrow(text, step, enabled) {
    const arrow = document.createElement("span");

    arrow.textContent  = text;
    arrow.className    = "level-arrow";
    arrow.dataset.step = step;
    if (!enabled) {
        arrow.classList.add("level-arrow-off");
    }
    return arrow;
}

/*****************************************************************************
 * Redraw cell
 *****************************************************************************/
function uiCellRedraw(board, x, y) {
    /* Get DOM element for counter */
    let cell = document.getElementById("cell-" + x + "-" + y);

    /* Set background */
    if (board.resolved(x, y)) {
        cell.style.background = "#67BFEC";
    } else {
        cell.style.background = "none";
    }

}


/* Draw cell digits, empty when zero, same baseline shift as dottium hints */
function uiValuesDraw(context, board) {
    const fontYShift = 0.3 * globals.cellSize; /* 0.4 of font size, Oswald digit middle */

    context.font      = (0.75 * globals.cellSize) + "px Oswald, sans-serif"; /* Same as SVG, 6 of 8 */
    context.fillStyle = INK_COLOR;
    context.textAlign = "center";

    for (let y = 0; y < board.height; y++) {
        for (let x = 0; x < board.width; x++) {
            if (board.values[x][y] == 0) {
                continue;
            }

            context.fillText(board.values[x][y], globals.cellSize * (x + 0.5), globals.cellSize * (y + 0.5) + fontYShift);
        }
    }
}


/* Draw thin dashed lines between cells, pattern repeats once per cell */
function uiGridDraw(context, board) {
    const pixelRatio = window.devicePixelRatio || 1;
    const gridWidth  = 1 / pixelRatio;   /* One device pixel, always sharp */
    const gridShift  = 0.5 / pixelRatio; /* Center of the pixel */

    context.save();
    context.translate(gridShift, gridShift); /* Line fills one whole pixel */
    context.beginPath();
    context.lineWidth   = gridWidth;
    context.strokeStyle = INK_COLOR;
    context.setLineDash(GRID_DASH.map(part => part * globals.cellSize));

    /* Vertical lines */
    for (let x = 1; x < board.width; x++) {
        context.moveTo(globals.cellSize * x, 0);
        context.lineTo(globals.cellSize * x, globals.cellSize * board.height);
    }

    /* Horizontal lines */
    for (let y = 1; y < board.height; y++) {
        context.moveTo(0, globals.cellSize * y);
        context.lineTo(globals.cellSize * board.width, globals.cellSize * y);
    }

    context.stroke();
    context.restore(); /* Dash off for walls */
}


function uiElementsRedraw(board) {
    const context = elements.canvas.getContext('2d');

    /* Canvas fills board, setting size also clears it */
    const pixelRatio = window.devicePixelRatio || 1;
    const canvasRect = elements.canvas.getBoundingClientRect(); /* Exact size, not rounded */
    elements.canvas.width  = Math.round(canvasRect.width  * pixelRatio);
    elements.canvas.height = Math.round(canvasRect.height * pixelRatio);
    context.scale(pixelRatio, pixelRatio);

    /* Grid 0,0 after margin */
    const margin = uiBoardMargin();
    context.translate(margin, margin);

    /* Draw grid and digits under walls */
    uiGridDraw(context, board);
    uiValuesDraw(context, board);

    /* Odd width lines move half pixel to sit on whole pixels */
    context.save();
    const lineShift = uiLineShift(globals.frameWidth);
    context.translate(lineShift, lineShift);

    /* Draw walls */
    context.beginPath();
    context.lineWidth = globals.frameWidth; /* Snapped to device pixels, sharp */
    context.lineCap = "round"; /* Smooth wall ends and corners */
    context.strokeStyle = INK_COLOR;

    /* Draw vertical walls */
    for (let x = 0; x < board.width + 1; x++) {
        for (let y = 0; y < board.height; y++) {
            if (board.getVerticalWall(x, y) > 0) {
                context.moveTo(globals.cellSize * x, globals.cellSize * y);
                context.lineTo(globals.cellSize * x, globals.cellSize * (y + 1));
            }
        }
    }

    /* Draw horizontal walls */
    for (let y = 0; y < board.height + 1; y++) {
        for (let x = 0; x < board.width; x++) {
            if (board.getHorizontalWall(x, y) > 0) {
                context.moveTo(globals.cellSize * x, globals.cellSize * y);
                context.lineTo(globals.cellSize * (x + 1), globals.cellSize * y);
            }
        }
    }

    context.stroke();
    context.restore(); /* Back to unshifted grid */
}

/* Redraw when Oswald is loaded, canvas does not do it itself */
document.fonts.load("16px Oswald").then(function () {
    if (globals.game) {
        uiElementsRedraw(globals.game.board);
    }
});

function uiBoardRedraw(board) {
    /* Redraw cell content */
    for (let y = 0; y < board.height; y++) {
        for (let x = 0; x < board.width; x++) {
            /* Redraw item image */
            uiCellRedraw(board, x ,y);
        }
    }

    /* Redraw grid and walls */
    uiElementsRedraw(board);

    /* Redraw info */
    uiInfoRedraw(globals.game);

    /* Redraw buttons */
    uiButtonsRedraw(globals.game);
}

/* No input during solve animation or while modal shows */
function uiInputBlocked() {
    return globals.animating || modalVisible();
}


/*****************************************************************************
 * Scale for page elements, 1 at base cell, at most max
 *****************************************************************************/
function uiElementScale(cellSize) {
    const scale = cellSize / ELEMENT_SCALE_BASE_CELL;

    if (scale < 1) {
        return 1;
    }
    if (scale > ELEMENT_SCALE_MAX) {
        return ELEMENT_SCALE_MAX;
    }
    return scale;
}


/*****************************************************************************
 * Frame width moves evenly from min to max as cell grows
 *****************************************************************************/
function uiFrameBlend(cellSize) {
    /* Smallest and biggest cell, from screen min and widest width in CSS */
    const style    = getComputedStyle(document.documentElement);
    const cells    = globals.boardMaxSize + 2 * globals.boardMargin;
    const minCell  = Math.floor(parseFloat(style.getPropertyValue("--game-screen-min-width")) / cells);
    const maxCell  = Math.floor(parseFloat(style.getPropertyValue("--game-screen-widest")) / cells);

    let part = (cellSize - minCell) / (maxCell - minCell);

    /* Stay inside min and max */
    part = Math.min(Math.max(part, 0), 1);

    return FRAME_MIN_WIDTH + (FRAME_MAX_WIDTH - FRAME_MIN_WIDTH) * part;
}


/*****************************************************************************
 * Frame line width snapped to odd whole device pixels, at least 1
 *****************************************************************************/
function uiFrameWidth(cellSize) {
    const pixelRatio  = window.devicePixelRatio || 1;
    const frameWidth  = uiFrameBlend(cellSize) * pixelRatio; /* In device pixels */
    let   framePixels = Math.round(frameWidth);

    /* Odd count centers the one pixel dashed line, go to nearer odd, tie goes thinner */
    if (framePixels % 2 === 0) {
        if (frameWidth > framePixels) {
            framePixels += 1;
        } else {
            framePixels -= 1;
        }
    }
    framePixels = Math.max(1, framePixels);

    return framePixels / pixelRatio;
}


/*****************************************************************************
 * Button border width, same math as dottium frame
 *****************************************************************************/
function uiButtonWidth() {
    const pixelRatio  = window.devicePixelRatio || 1;
    const cellSize    = Math.floor(elements.screen.clientWidth / BUTTON_CELLS);
    const buttonWidth = Math.min(BUTTON_WIDTH * cellSize, BUTTON_MAX_WIDTH);
    const framePixels = Math.max(1, Math.round(buttonWidth * pixelRatio));

    return framePixels / pixelRatio;
}


/*****************************************************************************
 * Half device pixel shift for odd width lines, else zero
 *****************************************************************************/
function uiLineShift(lineWidth) {
    const pixelRatio = window.devicePixelRatio || 1;
    const linePixels = Math.round(lineWidth * pixelRatio);

    if (linePixels % 2 === 1) {
        return 0.5 / pixelRatio;
    }
    return 0;
}


/*****************************************************************************
 * Margin around grid in whole pixels, fits corner dot and line shift
 *****************************************************************************/
function uiBoardMargin() {
    return Math.ceil(globals.frameWidth + uiLineShift(globals.frameWidth));
}


/*****************************************************************************
 * Setup board, shrink screen until page fits in window height
 *****************************************************************************/
function uiBoardSetup(board) {
    /* Start from CSS width, so window grow gives room back */
    elements.screen.style.maxWidth = "";
    uiBoardBuild(board);

    /* Shrink at least one px per cell, so cell size drops */
    const cellsAcross = globals.boardMaxSize + 2 * globals.boardMargin;

    /* Few tries, each shrinks by overflow */
    for (let tryIndex = 0; tryIndex < 4; tryIndex++) {
        const overflow = document.documentElement.scrollHeight - window.innerHeight;
        if (overflow <= 0) {
            return;
        }

        const shrink = Math.ceil(Math.max(overflow, cellsAcross));
        elements.screen.style.maxWidth = (elements.screen.clientWidth - shrink) + "px";
        uiBoardBuild(board);
    }
}


/*****************************************************************************
 * Build board elements for current screen width
 *****************************************************************************/
function uiBoardBuild(board) {

    /* Calculate board grid size, margin on both sides takes room too */
    globals.cellSize = Math.floor((elements.screen.clientWidth) / (globals.boardMaxSize + 2 * globals.boardMargin));

    /* Walls use whole device pixels */
    globals.frameWidth = uiFrameWidth(globals.cellSize);

    /* Buttons and modal use dottium line width */
    document.documentElement.style.setProperty("--button-width", uiButtonWidth() + "px");

    /* Title, buttons, info and instructions grow with board */
    document.documentElement.style.setProperty("--element-scale", uiElementScale(globals.cellSize));

    /* Clear elements in board */
    while (elements.grid.firstChild) {
        elements.grid.removeChild(elements.grid.firstChild);
    }

    /* Margin as padding so canvas covers outer walls */
    elements.board.style.padding = uiBoardMargin() + "px";

    /* Board width, CSS auto margins center it */
    elements.board.style.width = globals.cellSize * board.width + "px";

    /* Create grid and add cells */
    for (let y = 0; y < board.height; y++) {
        /* Create row */
        let newRow = document.createElement("div");
        newRow.className = "grid-row";
        elements.grid.appendChild(newRow);

        for (let x = 0; x < board.width; x++) {
            /* Create cell */
            let newCell = document.createElement("div");
            newCell.className    = "grid-cell";
            newCell.id           = "cell-" + x + "-" + y;

            newCell.style.width      = globals.cellSize + "px";
            newCell.style.height     = globals.cellSize + "px";

            newRow.appendChild(newCell);

        }
    }

    /* Whole device pixels keep canvas crisp */
    uiBoardSnap(0);

    /* Redraw board */
    uiBoardRedraw(board);
}


/*****************************************************************************
 * Move board to whole device pixels, centering can give half pixels
 *****************************************************************************/
function uiBoardSnap(baseLeft) {
    const pixelRatio = window.devicePixelRatio || 1;

    /* Measure from base place, not from old shift */
    elements.board.style.left = baseLeft + "px";
    elements.board.style.top  = "0px";

    /* Shift by rest to nearest device pixel */
    const rect      = elements.canvas.getBoundingClientRect();
    const shiftLeft = (Math.round(rect.left * pixelRatio) - rect.left * pixelRatio) / pixelRatio;
    const shiftTop  = (Math.round(rect.top  * pixelRatio) - rect.top  * pixelRatio) / pixelRatio;

    elements.board.style.left = (baseLeft + shiftLeft) + "px";
    elements.board.style.top  = shiftTop + "px";
}

/*****************************************************************************
 * Refresh board elements and check if game over
 *****************************************************************************/
function uiGridAnimationEnd(event) {
    /* Skip child animations, like modal fade in */
    if (event.target != elements.board) {
        return;
    }

    event.stopPropagation();
    elements.board.removeEventListener("animationend", uiGridAnimationEnd); /* One level change only */
    globals.animating = false;

    gameStart(globals.game.level + 1); /* Start new level */
    return false;
}


/*****************************************************************************
 * Redraw UI
 *****************************************************************************/
function uiRedraw() {
    /* Solved level opens next one for > */
    if (globals.game.board.solved() && globals.game.level + 1 > options.reached) {
        options.reached = globals.game.level + 1;
    }

    /* Redraw game board */
    uiBoardRedraw(globals.game.board);

    /* Save after every change */
    gameSave();

    /* Check if end of level */
    if (globals.game.board.solved()) {
        /* Last level, fade in game over modal, board stays */
        if (globals.game.level + 1 >= options.challenges.length) {
            modalShow(gameOverTextGet(), gameOverLineGet(), true); /* Fade in, a bit faster than level change */
            return;
        }

        /* Start animation to next level, block input and gray buttons */
        globals.animating = true;
        uiButtonsRedraw(globals.game);
        elements.board.addEventListener("animationend", uiGridAnimationEnd);
        elements.board.style.animation = "none";
        elements.board.offsetHeight; /* trigger reflow */
        elements.board.style.animation = "image-appear 1.0s ease-in 0.4s 1 reverse"; /* 2x slower */
    }
}



//document.getElementById("debug-text").innerHTML = window.innerWidth;


const canvas = document.getElementById('canvas')

const ctx = canvas.getContext('2d')

canvas.width = innerWidth
canvas.height = innerHeight

ctx.translate(0, canvas.height)
ctx.scale(1, -1)

ctx.font = '30px Arial'

ctx.lineWidth = 5

const halfX = innerWidth / 2
const halfY = innerHeight / 2

const pxLen = 10;
const half = pxLen / 2;

let decay = 0.93;

const x = 400
const y = 500
const ir = 40
const irSq = ir * ir

const maxCellX = Math.floor(innerWidth / ir)
const maxCellY = Math.floor(innerHeight / ir)

const gravity = -2000;

const numParticles = 2000

let targetDensity = 0.009

const isolevel = targetDensity * 0.5;

let minDensity = targetDensity * 0.1

let maxMult = 1 / minDensity

let pressureMult = 1e6

let mouse = {x: 0, y: 0, down: [false, false, false]}

const mouseRadius = 10

const mouseStrength = 3e3

const mrSq = mouseRadius * mouseRadius

let useHalves = false;

const columns = Math.floor(canvas.width / pxLen);

const rows = Math.floor(canvas.height / pxLen);

let values = []

for (let i = 0; i < columns + 1; i++) {
    values[i] = []
}

const balls = []

const densities = []

const spatialCells = []

let startIndices = new Array(10000).fill(-1)

const cellOffsets = [
    {x: -1, y: -1},
    {x: 0, y: -1},
    {x: 1, y: -1},
    {x: -1, y: 0},
    {x: 0, y: 0},
    {x: 1, y: 0},
    {x: -1, y: 1},
    {x: 0, y: 1},
    {x: 1, y: 1}
]

addEventListener('mousemove', (e) => {
    mouse.x = e.x
    mouse.y = innerHeight - e.y
})

addEventListener('mousedown', (e) => {
    mouse.down[e.button] = true
})

addEventListener('mouseup', (e) => {
    mouse.down[e.button] = false
})

addEventListener('contextmenu', e => e.preventDefault())

for (let i = 0; i < numParticles; i++) {
    let x = Math.random() * canvas.width * 0.95 + canvas.width * 0.025
    let y = Math.random() * canvas.width * 0.95 + canvas.width * 0.025
    balls[i] = {
        x,
        y,
        vx: 0,
        vy: 0,
        r: 5,//Math.round(Math.random() * 50) + 10,
        e: 0.9
    }

    densities[i] = getDensity(x, y)
}

function circle(x, y, r, colour) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 2 * Math.PI)
    ctx.fillStyle = colour
    ctx.fill()
}

function text(text, x, y) {
    ctx.save()
    ctx.scale(1, -1)
    ctx.translate(0, -innerHeight)
    ctx.fillStyle = 'white'
    ctx.fillText(text, x, y)
    ctx.restore()
}

function arrow(x1, y1, x2, y2) {
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.strokeStyle = 'rgb(0, 150, 0)'
    ctx.stroke()

    circle(x2, y2, 5, 'rgb(0, 180, 0)')
}

let lastTime = performance.now()

function smoothInfluence(distance) {
    if (distance >= ir) return 0;

    let volume = Math.PI * Math.pow(ir, 4) / 6;

    let value = ir - distance

    if (value < 0) return 0;

    else return value * value / volume;
}

function smoothInfluenceDerivative(distance) {
    if (distance >= ir) return 0;

    let f = ir - distance

    let scale = 12 / (Math.PI * Math.pow(ir, 4))

    return scale * f;
}

function getDensity(x, y) {
    let density = 0;
    let mass = 1;

    for (let b of balls) {
        let dx = (x - b.x)
        let dy = (y - b.y)

        let distSq = dx * dx + dy * dy
        if (distSq > irSq) continue;

        let distance = Math.sqrt(distSq)
        //console.log(distance)
        let influence = smoothInfluence(distance)
        density += mass * influence;
    }

    return density;
}

function getPressure(density) {
    let dx = density - targetDensity
    if (dx <= 0) return 0;
    return dx * pressureMult
}

function getSharedPressure(d1, d2) {
    let p1 = getPressure(d1)
    let p2 = getPressure(d2)
    
    return (p1 / (d1 * d1)) + (p2 / (d2 * d2))
}

function toCell(x, y) {
    return {x: Math.floor(x / ir), y: Math.floor(y / ir)}
}

function cellHash(x, y) {
    return (Math.abs(x * 73856093) ^ Math.abs(y * 19349663)) % 40000;
}

function updateSpatial() {
    spatialCells.length = 0;
    startIndices.fill(-1)

    for (let i = 0; i < balls.length; i++) {
        let {x, y} = toCell(balls[i].x, balls[i].y)

        if (!spatialCells[x]) spatialCells[x] = []
        if (!spatialCells[x][y]) spatialCells[x][y] = []
        spatialCells[x][y].push(i)
    }
    //console.log(spatialCells)
    //console.log(startIndices)
}

function getForceSpatial(index) {
    let d1 = densities[index];
    let mass = 1;
    let {x, y} = balls[index]
    let {x: cellX, y: cellY} = toCell(x, y)
    let f = {x: 0, y: 0}

    for (let {x: offsetX, y: offsetY} of cellOffsets) {
        let newX = cellX + offsetX
        let newY = cellY + offsetY
        if (newX < 0 || newY < 0 || newX > maxCellX || newY > maxCellY) continue;

        let col = spatialCells[newX]
        if (!col || col.length == 0) continue;
        
        let arr = col[newY]

        if (!arr || arr.length == 0) continue;

        for (let i = 0; i < arr.length; i++) {
            let ballIndex = arr[i]

            let p = balls[ballIndex]

            let dx = x - p.x
            let dy = y - p.y

            let distSq = dx * dx + dy * dy

            if (distSq > irSq) continue;

            // Do something

            let distance = Math.sqrt(distSq)

            if (distance > 0) {
                dx /= distance
                dy /= distance
            }
            else {
                dx = Math.random() - 0.5
                dy = Math.random() - 0.5
            }

            let slope = smoothInfluenceDerivative(distance)

            let d2 = densities[ballIndex]
            if (d2 < minDensity) d2 = minDensity

            let pressure = getSharedPressure(d2, d1)

            let scalar = pressure * slope * mass

            f.x += scalar * dx
            f.y += scalar * dy
        }
    }

    return f;
}

function getDensitySpatial(x, y) {
    let density = 0
    let mass = 1;
    let {x: cellX, y: cellY} = toCell(x, y)

    for (let {x: offsetX, y: offsetY} of cellOffsets) {
        let newX = cellX + offsetX
        let newY = cellY + offsetY
        if (newX < 0 || newY < 0 || newX > maxCellX || newY > maxCellY) {
            continue;
        }
        let col = spatialCells[newX]
        if (!col || col.length == 0) continue;
        let arr = col[newY]

        if (!arr || arr.length == 0) continue;

        //if (key < 0 || isNaN(key)) continue;

        //console.log('start', startIndex)

        for (let i = 0; i < arr.length; i++) {
            let index = arr[i]

            let p = balls[index]

            let dx = x - p.x
            let dy = y - p.y

            let distSq = dx * dx + dy * dy

            if (distSq > irSq) continue;

            // Do something

            let distance = Math.sqrt(distSq)
            let influence = smoothInfluence(distance)
            density += mass * influence
        }
    }

    return density
}

function interactionForce(index) {
    let f = {x: 0, y: 0}
    
    let multi = 0;

    if (mouse.down[0]) multi = 1
    else if (mouse.down[2]) multi = -1
    else return f;

    let p = balls[index]

    let dx = mouse.x - p.x
    let dy = mouse.y - p.y
    let distSq = dx * dx + dy * dy

    if (distSq < mrSq) return f;

    let distance = Math.sqrt(distSq)

    if (distance < mouseRadius * 0.5) return f;

    dx /= distance
    dy /= distance

    let t = 1 //- distance / mouseRadius;

    f.x += (dx * mouseStrength - p.vx * t * t) * multi
    f.y += (dy * mouseStrength - p.vy * t * t) * multi

    //if (index == 0) console.log(f)

    return f;
}

function getBoundaryForce(b) {
    let f = {x: 0, y: 0};
    // The distance from the wall where repulsion begins
    let boundaryDist = ir / 2; 
    // This needs to be strong enough to counteract gravity and pressure
    let boundaryStrength = 50; 

    if (b.x < boundaryDist) {
        f.x += (boundaryDist - b.x) * boundaryStrength;
    } else if (b.x > canvas.width - boundaryDist) {
        f.x -= (b.x - (canvas.width - boundaryDist)) * boundaryStrength;
    }

    if (b.y < boundaryDist) {
        f.y += (boundaryDist - b.y) * boundaryStrength;
    } else if (b.y > canvas.height - boundaryDist) {
        f.y -= (b.y - (canvas.height - boundaryDist)) * boundaryStrength;
    }

    return f;
}

function collide(b) {
    if (b.x <= b.r) {
        b.x = b.r
        if (b.vx < 0) {
            b.vx *= -b.e
        }
    }
    else if (b.x >= canvas.width - b.r) {
        b.x = canvas.width - b.r
        if (b.vx > 0) {
            b.vx *= -b.e
        }
    }

    if (b.y <= b.r) {
        b.y = b.r
        if (b.vy < 0) {
            b.vy *= -b.e
        }
    }
    else if (b.y >= canvas.height - b.r) {
        b.y = canvas.height - b.r
        if (b.vy > 0) {
            b.vy *= -b.e
        }
    }
}

function lerp(a, b, t) {
    return a + (b-a) * t
}

function getColour(d, target) {
    
    let t = Math.max(0, Math.min(1, (d - target) / target))

    let b = lerp(255, 100, t)

    return `rgb(0, 0, ${b})`
}

function getMarchingColour(x, y, d, target) {
    if (x >= 1 && y >= 1) return getColour(d, target)
    let newX, newY;
    if (x < 1) newX = x + 1
    if (y < 1) newY = y + 1

    let newD = getDensitySpatial(newX, newY)

    return getColour(newD, target)
}

// Marching Squares starts here

function lerp2D(A,B,t) {
    return {
        x: A.x + (B.x - A.x) * t,
        y: A.y + (B.y - A.y) * t
    }
}

function calcValues() {
    for (let i = 0; i < columns + 1; i++) {
        values[i].length = 0
        for (let j = 0; j < rows + 1; j++) {
            let val = 0

            let x = i * pxLen
            let y = j * pxLen

            // Do something

            val = getDensitySpatial(x, y)

            values[i][j] = val
        }
    }
}

function shape(...points) {
    ctx.beginPath()
    ctx.moveTo(points[0].x, points[0].y)
    for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y)
    }
    ctx.closePath()
    ctx.fill()
}

function getState(a, b, c, d) {
    let state = 0
    if (a >= isolevel) {
        state += 1
    }
    if (b >= isolevel) {
        state += 2
    }
    if (c >= isolevel) {
        state += 4
    }
    if (d >= isolevel) {
        state += 8
    }
    return state;
}

function doMarching() {
    ctx.fillStyle = 'black'
    ctx.fillRect(0,0,canvas.width, canvas.height)

    ctx.save()
    ctx.translate(-pxLen, -pxLen)

    for (let i = 0; i < columns - 1; i++) {
        for (let j = 0; j < rows - 1; j ++) {
            const x = i * pxLen;
            const y = j * pxLen;

            // ctx.beginPath()
            // ctx.moveTo(x,y)
            // ctx.lineTo(x + pxLen, y)
            // ctx.moveTo(x, y)
            // ctx.lineTo(x, y + pxLen)
            // ctx.strokeStyle = 'orange'
            // ctx.lineWidth = 5
            // ctx.stroke()

            const topleft = values[i + 1][j + 1]
            const topright = values[i + 2][j + 1]
            const bottomleft = values[i + 1][j + 2]
            const bottomright = values[i + 2][j + 2]

            const tl = {x, y}
            const tr = {x: x + pxLen, y}
            const br = {x: x + pxLen, y: y + pxLen}
            const bl = {x, y: y + pxLen}

            const topT = (isolevel - topleft) / (topright - topleft)

            const leftT = (isolevel - topleft) / (bottomleft - topleft)

            const rightT = (isolevel - topright) / (bottomright - topright)

            const bottomT = (isolevel - bottomleft) / (bottomright - bottomleft)

            let a, b, c, d;

            if (useHalves) {            
                a = {x: x + half, y}
                b = {x: x + pxLen, y: y + half}
                c = {x: x + half, y: y + pxLen}
                d = {x, y: y + half}
            }
            else {
                a = {x: lerp(tl.x, tr.x, topT), y}
                b = {x: x + pxLen, y: lerp(tr.y, br.y, rightT)}
                c = {x: lerp(bl.x, br.x, bottomT), y: y + pxLen}
                d = {x, y: lerp(tl.y, bl.y, leftT)}

                // circle(a.x, a.y, 5, 'red')
                // circle(b.x, b.y, 5, 'red')
                // circle(c.x, c.y, 5, 'red')
                // circle(d.x, d.y, 5, 'red')

                // circle(x + half, y, 5, 'blue')
                // circle(x + pxLen, y + half, 5, 'blue')
                // circle(x + half, y+ pxLen, 5, 'blue')
                // circle(x, y + half, 5, 'blue')
            }

            const state = getState(bottomleft, bottomright, topright, topleft)
            if (state == 0) continue;
            /*

    O---a---O
    |       |
    d       b
    |       |
    O---c---O
                0b(tl, tr, br, bl)
    */
            let avg = (topleft + topright + bottomleft + bottomright) * 0.25
            ctx.fillStyle = getMarchingColour(x, y, avg, targetDensity)//'blue' //`rgb(0, ${Math.round((topleft + topright + bottomleft + bottomright) / 4 * 255)}, 0)`
            switch(state) {
                case 0b1000:
                    //top left only
                    shape(tl, a, d)
                    break;
                case 0b0100:
                    //top right only
                    shape(tr, a, b)
                    break;
                case 0b0001:
                    //bottom left only
                    shape(bl, c, d)
                    break;
                case 0b0010:
                    //bottom right only
                    shape(br, b, c)
                    break;
                case 0b1100:
                    //top only
                    shape(tl, tr, b, d)
                    break;
                case 0b0011:
                    //bottom only
                    shape(bl, br, b, d)
                    break;
                case 0b1001:
                    //left only
                    shape(tl, bl, c, a)
                    break;
                case 0b0110:
                    //right only
                    shape(tr, br, c, a)
                    break;
                case 0b1010:
                    //tl and br
                    shape(tl, a, b, br, c, d)
                    break;
                case 0b0101:
                    //bl and tr
                    shape(bl, d, a, tr, b, c)
                    break;
                case 0b1110:
                    //not bl
                    shape(tl, tr, br, c, d)
                    break;
                case 0b1101:
                    //not br
                    shape(tl, tr, b, c, bl)
                    break;
                case 0b1011:
                    //not tr
                    shape(tl, a, b, br, bl)
                    break;
                case 0b0111:
                    //not tl
                    shape(tr, br, bl, d, a)
                    break;
                case 0b1111:
                    shape(tl, tr, br, bl)
                    break;
            }

            continue;

            ctx.strokeStyle = 'green'

            ctx.strokeStyle = 'blue'
            ctx.strokeRect(x, y, pxLen, pxLen)
        }
    }

    ctx.restore()
}

let dt = 1 / 60

let lastFPSUpdate = performance.now()

let f = 0

let fps = 60

function update(timestamp) {
    requestAnimationFrame(update)
    
    //if (!started) return;

    updateSpatial()

    //console.log('running')

    f++

    let sinceUpdate = timestamp - lastFPSUpdate

    if (sinceUpdate >= 1000) {
        fps = f;
        f = 0;
        lastFPSUpdate = timestamp
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Update densities first, using new spatial data
    for (let i = 0; i < balls.length; i++) {
        densities[i] = getDensitySpatial(balls[i].x, balls[i].y);
    }

    for (let i = 0; i < balls.length; i++) {
        let ball = balls[i]
        ball.vy += gravity * dt

        let force = getForceSpatial(i)

        let mouseForce = interactionForce(i)

        let boundaryForce = getBoundaryForce(ball)

        // let mult = 1 / densities[i]

        // if (mult > maxMult) {
        //     mult = maxMult
        // }

        // force.x *= mult
        // force.y *= mult

        //console.log(gradient)
        
        ball.vx += (force.x + mouseForce.x + boundaryForce.x) * dt
        ball.vy += (force.y + mouseForce.y + boundaryForce.y) * dt
        //else console.log(i)

        //console.log(ball.vx, ball.vy)     

        ball.x += ball.vx * dt
        ball.y += ball.vy * dt

        ball.vx *= decay
        ball.vy *= decay

        //console.log(ball.x, ball.y)

        collide(ball)

        //circle(ball.x, ball.y, ball.r, getColour(densities[i], targetDensity))
    }

    calcValues()

    doMarching()

    text(fps, 100, 100)

    //console.log(densities[0], targetDensity)

    //circle(x, y, ir, 'rgba(100,100,255,0.5)')

    lastTime = timestamp
}

requestAnimationFrame(update)
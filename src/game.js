const $ = (id) => document.getElementById(id);

class Game {
    constructor(width=640,height=640) {
        this.width = width
        this.height = height
        this.container = $('game_container')
        this.canvas = document.createElement('canvas');
        this.cell = {
            width:10,
            height:10
        }
        this.game_state = new BigUint64Array(64);
        this.prev_apple = {
            x:-1,
            y:-1
        }
        this.snake_state = [];
        this.snake_dir = ['right'];
        this.snake_base_len = 30;
    }

    _init() {
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        this.container.appendChild(this.canvas);
        for (var i=0;i<this.snake_base_len;i++) {
            this.snake_state[i] = ((32-i)<<8) | 32;
        }
        this.lastTime = 0;
        this.tickCounter = 0;
        this.tickInterval = 100;
    }

    start() {
        this._init();
        this.draw_background();
        this.drop_apple();
        this.drop_snake();
        this.draw_cells();
        requestAnimationFrame((ts) => {
            this.lastTime = ts; // Initialize with real timestamp
            this.gameLoop(ts);
        });
    }

    draw_background() {
        const ctx = this.canvas.getContext('2d')
        ctx.fillStyle = '#121314'
        ctx.fillRect(0,0,this.width,this.height)
    }

    isZero(x, y) {
        return ((this.game_state[y] & (1n << (63n - BigInt(x)))) === 0n);
    }

    set(x,y) {
        this.game_state[y] |= 1n<<(63n-BigInt(x))
    }

    reset(x,y) {
        this.game_state[y] &= ~(1n<<(63n-BigInt(x)))
    }

    draw_cells() {
        const ctx = this.canvas.getContext('2d')
        const [height,width,ch,cw] = [this.height,this.width,this.cell.height,this.cell.width]
        const spacing = 0
        for(var y=0;y<height/ch;y++) {
            for(var x=0;x<width/cw;x++) {
                if (this.isZero(x, y)) {
                    ctx.fillStyle = '#191A1B';
                } else if (x === this.prev_apple.x && y === this.prev_apple.y) {
                    ctx.fillStyle = '#10b981'; // Green apple
                } else {
                    ctx.fillStyle = '#ca0000'; // Red snake
                }
                ctx.fillRect(x*cw+spacing,y*ch+spacing,cw-spacing,ch-spacing);
            }
        }
    }

    drop_apple() {
        let x, y;
        // Keep rolling until an empty bitboard spot is found
        do {
            x = Math.floor(Math.random() * 64);
            y = Math.floor(Math.random() * 64);
        } while (!this.isZero(x, y));

        this.set(x, y);
        this.prev_apple.x = x;
        this.prev_apple.y = y;
    }

    drop_snake() {
        for (var seg = 0;seg<this.snake_state.length;seg++) {
            const segment = this.snake_state[seg]
            const x = segment>>8
            const y = segment&0xFF
            this.set(x,y)
        }
    }

    move(dir) {
        let headX = this.snake_state[0] >> 8;
        let headY = this.snake_state[0] & 0xFF;

        switch (dir[0]) {
            case 'right': headX += 1; break;
            case 'left':  headX -= 1; break;
            case 'up':    headY -= 1; break;
            case 'down':  headY += 1; break;
        }

        // Wrap bounds
        headX = (headX + 64) % 64;
        headY = (headY + 64) % 64;

        const ateApple = (this.prev_apple.x === headX && this.prev_apple.y === headY);

        // 1. Remove tail first if not growing
        if (!ateApple) {
            const tail = this.snake_state.pop();
            this.reset(tail >> 8, tail & 0xFF);
        }

        // 2. O(1) Collision Check via Bitboard
        // If the bit is already occupied and it isn't the apple, the snake collided with itself.
        if (!this.isZero(headX, headY) && !ateApple) {
            return false; // Collision detected (Game Over)
        }

        // 3. Place new head
        const newHead = (headX << 8) | headY;
        this.snake_state.unshift(newHead);
        this.set(headX, headY);

        if (ateApple) {
            this.drop_apple();
        }

        if (dir.length > 1) {
            this.snake_dir.shift();
        }

        return true; // Move successful
    }

    tick() {
        this.move(this.snake_dir);
        this.draw_cells();
    }

    gameLoop(timestamp = 0) {
        const deltaTime = timestamp - this.lastTime;
        this.lastTime = timestamp;

        this.tickCounter += deltaTime;
        if (this.tickCounter >= this.tickInterval) {
            const isAlive = this.move(this.snake_dir);
            
            if (!isAlive) {
                this.container.style.filter = "grayscale(1)";
                return; // Stop the animation loop
            }

            this.draw_cells();
            this.tickCounter -= this.tickInterval;
        }
        requestAnimationFrame((ts) => this.gameLoop(ts));
    }
}

window.addEventListener('keydown', (event) => {
    const last = game.snake_dir[game.snake_dir.length - 1];
    if (event.key === 'ArrowRight' && last !== 'left' && last !== 'right') game.snake_dir.push('right');
    if (event.key === 'ArrowLeft' && last !== 'right' && last !== 'left') game.snake_dir.push('left');
    if (event.key === 'ArrowDown' && last !== 'up' && last !== 'down') game.snake_dir.push('down');
    if (event.key === 'ArrowUp' && last !== 'down' && last !== 'up') game.snake_dir.push('up');
});
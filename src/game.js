const $ = (id) => document.getElementById(id);

class Game {
    constructor(width = 640, height = 640) {
        this.width = width;
        this.height = height;
        this.container = $('game_container');
        this.canvas = document.createElement('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.cell = { width: 10, height: 10 };
        this.game_state = new BigUint64Array(64);
        this.prev_apple = { x: -1, y: -1 };
        this.snake_state = [];
        this.snake_dir = ['right'];
        this.snake_base_len = 5;
        this.move_constantly = false;
        this.ai_mode = true;
    }
    
    getter() {
        const ay = (this.snake_state[0] & 0xFF);
        const ax = (this.snake_state[0] >> 8);
        const bx = this.prev_apple.x;
        const by = this.prev_apple.y;
        const height = 64;
        const width = 64;
        const snake_state = this.snake_state;
        return {ay:ay,ax:ax,by:by,bx:bx,height:height,width:width,snake_state:snake_state}
    }

    set_snake_dir(dir) {
        this.snake_dir = dir
    }

    _init() {
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        this.container.appendChild(this.canvas);
        this.canvas.id = 'canvas'
        
        for (let i = 0; i < this.snake_base_len; i++) {
            const x = (32 - i + 64) % 64;
            this.snake_state[i] = (x << 8) | 32;
        }

        this.lastTime = 0;
        this.tickCounter = 0;
        this.tickInterval = 10;
    }

    start() {
        this._init();
        this.draw_background();
        this.drop_snake();
        this.drop_apple();
        this.draw_all();
        requestAnimationFrame((ts) => {
            this.lastTime = ts;
            this.gameLoop(ts);
        });
    }

    draw_background() {
        this.ctx.fillStyle = '#191A1B';
        this.ctx.fillRect(0, 0, this.width, this.height);
    }

    isZero(x, y) {
        return (this.game_state[y] & (1n << (63n - BigInt(x)))) === 0n;
    }

    set(x, y) {
        this.game_state[y] |= 1n << (63n - BigInt(x));
    }

    reset(x, y) {
        this.game_state[y] &= ~(1n << (63n - BigInt(x)));
    }

    draw_cell(x, y, color) {
        this.ctx.fillStyle = color;
        this.ctx.fillRect(x * this.cell.width, y * this.cell.height, this.cell.width, this.cell.height);
    }

    draw_all() {
        this.draw_background();
        this.draw_cell(this.prev_apple.x, this.prev_apple.y, '#10b981');
        for (const segment of this.snake_state) {
            this.draw_cell(segment >> 8, segment & 0xFF, '#ca0000');
        }
    }

    drop_apple() {
        let x, y;
        do {
            x = Math.floor(Math.random() * 64);
            y = Math.floor(Math.random() * 64);
        } while (!this.isZero(x, y));

        this.prev_apple.x = x;
        this.prev_apple.y = y;
        this.draw_cell(x, y, '#10b981');
        let states = game.getter()
        const ai = new AI(states['height'],states['width'])
        ai.setup_board(states['ay'],states['ax'],states['by'],states['bx'],states['snake_state'])
        let moves = ai.solve()
        game.set_snake_dir(moves)
    }

    drop_snake() {
        for (let i = 0; i < this.snake_state.length; i++) {
            const segment = this.snake_state[i];
            this.set(segment >> 8, segment & 0xFF);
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
            default: break;
        }

        if (headX > 63 || headX<0 || headY>63 || headY<0) {
            console.log(`Out of bounds! Last move ${dir[0]}`)
            return false
        }

        const ateApple = (this.prev_apple.x === headX && this.prev_apple.y === headY);

        if (!ateApple) {
            const tail = this.snake_state.pop();
            const tailX = tail >> 8;
            const tailY = tail & 0xFF;
            this.reset(tailX, tailY);
            this.draw_cell(tailX, tailY, '#191A1B');
        }

        // Self-collision check
        if (!this.isZero(headX, headY)) {
            console.log(`Ate self! Last move ${dir[0]}`)
            return false;
        }

        const newHead = (headX << 8) | headY;
        this.snake_state.unshift(newHead);
        this.set(headX, headY);
        this.draw_cell(headX, headY, '#ca0000');

        if (ateApple) {
            this.drop_apple();
        }

        if (dir.length > 1) {
            this.snake_dir.shift();
        }

        return true;
    }

    gameLoop(timestamp = 0) {
        const rawDelta = timestamp - this.lastTime;
        this.lastTime = timestamp;

        this.tickCounter += Math.min(rawDelta, 100);
        while (this.tickCounter >= this.tickInterval) {
            const isAlive = this.move(this.snake_dir);
            if (!isAlive) {
                this.canvas.style.filter = 'grayscale(1)';
                return;
            }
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
const $ = (id) => document.getElementById(id);

class Game {
    constructor(width = 400, height = 400, board_width = 20, board_height = 20) {
        this.width = width;
        this.height = height;
        this.board_width = Math.min(board_width, 64);
        this.board_height = Math.min(board_height, 64);
        this.container = $('game_container');
        this.canvas = document.createElement('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.cell = { width: this.width/this.board_width, height: this.height/this.board_height };
        this.game_state = new BigUint64Array(64);
        this.prev_apple = { x: -1, y: -1 };
        this.snake_state = [];
        this.snake_dir = ['right'];
        this.snake_base_len = 3;
        this.move_constantly = false;
        this.ai_mode = true;
        this.snake_color = "#00ca00"
        this.apple_color = "#ca0000"
        this.lastTime = 0;
        this.tickCounter = 0;
        this.tickInterval = 10;
    }
    
    getter() {
        const ay = (this.snake_state[0] & 0xFF);
        const ax = (this.snake_state[0] >> 8);
        const bx = this.prev_apple.x;
        const by = this.prev_apple.y;
        const height = this.board_height;
        const width = this.board_width;
        const snake_state = this.snake_state;
        return {ay:ay,ax:ax,by:by,bx:bx,height:height,width:width,snake_state:snake_state}
    }

    get_tail() {
        if (this.snake_state.length === 0) return null;
        const tail = this.snake_state[this.snake_state.length - 1];
        return {
            x: tail >> 8,
            y: tail & 0xFF
        };
    }

    set_snake_dir(dir) {
        this.snake_dir = dir
    }

    _init() {
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        this.container.appendChild(this.canvas);
        this.canvas.id = 'canvas'
        
        let startX = Math.floor(this.board_width / 2);
        let startY = Math.floor(this.board_height / 2);
        for (let i = 0; i < this.snake_base_len; i++) {
            const x = (startX - i + this.board_width) % this.board_width;
            this.snake_state[i] = (x << 8) | startY;
        }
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

    draw_snake_segment(index) {
        const segment = this.snake_state[index];
        const x = segment >> 8;
        const y = segment & 0xFF;

        const margin = 2;
        this.ctx.fillStyle = this.snake_color;
        
        const W = this.cell.width;
        const H = this.cell.height;

        this.ctx.fillRect(x * W + margin, y * H + margin, W - 2 * margin, H - 2 * margin);

        if (index > 0) {
            const prev = this.snake_state[index - 1];
            const px = prev >> 8;
            const py = prev & 0xFF;
            if (px === x - 1) this.ctx.fillRect(x * W, y * H + margin, margin, H - 2 * margin);
            if (px === x + 1) this.ctx.fillRect(x * W + W - margin, y * H + margin, margin, H - 2 * margin);
            if (py === y - 1) this.ctx.fillRect(x * W + margin, y * H, W - 2 * margin, margin);
            if (py === y + 1) this.ctx.fillRect(x * W + margin, y * H + H - margin, W - 2 * margin, margin);
        }

        if (index < this.snake_state.length - 1) {
            const next = this.snake_state[index + 1];
            const nx = next >> 8;
            const ny = next & 0xFF;
            if (nx === x - 1) this.ctx.fillRect(x * W, y * H + margin, margin, H - 2 * margin);
            if (nx === x + 1) this.ctx.fillRect(x * W + W - margin, y * H + margin, margin, H - 2 * margin);
            if (ny === y - 1) this.ctx.fillRect(x * W + margin, y * H, W - 2 * margin, margin);
            if (ny === y + 1) this.ctx.fillRect(x * W + margin, y * H + H - margin, W - 2 * margin, margin);
        }
    }

    draw_all() {
        this.draw_background();
        this.draw_cell(this.prev_apple.x, this.prev_apple.y, this.apple_color);
        for (let i = 0; i < this.snake_state.length; i++) {
            this.draw_snake_segment(i);
        }
    }

    drop_apple() {
        if (this.snake_state.length >= this.board_width * this.board_height) {
            console.log("Snake filled the board! You win!");
            this.prev_apple.x = -1;
            this.prev_apple.y = -1;
            return;
        }

        let empty_spots = [];
        for (let i = 0; i < this.board_width; i++) {
            for (let j = 0; j < this.board_height; j++) {
                if (this.isZero(i, j)) {
                    empty_spots.push({x: i, y: j});
                }
            }
        }

        if (empty_spots.length > 0) {
            const spot = empty_spots[Math.floor(Math.random() * empty_spots.length)];
            this.prev_apple.x = spot.x;
            this.prev_apple.y = spot.y;
            this.draw_cell(this.prev_apple.x, this.prev_apple.y, this.apple_color);
        }

        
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

        if (headX >= this.board_width || headX < 0 || headY >= this.board_height || headY < 0) {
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

            if (this.snake_state.length > 0) {
                const newTail = this.snake_state[this.snake_state.length - 1];
                this.draw_cell(newTail >> 8, newTail & 0xFF, '#191A1B');
                this.draw_snake_segment(this.snake_state.length - 1);
            }
        } else {
            // If we ate the apple, clear the remaining moves to force the AI to recalculate!
            // The previous path is no longer valid because the snake grew and the target changed.
            this.snake_dir.length = 1;
        }

        // Self-collision check
        if (!this.isZero(headX, headY)) {
            console.log(`Ate self! Last move ${dir[0]}`)
            return false;
        }

        const newHead = (headX << 8) | headY;
        this.snake_state.unshift(newHead);
        this.set(headX, headY);

        if (this.snake_state.length > 1) {
            const oldHead = this.snake_state[1];
            this.draw_cell(oldHead >> 8, oldHead & 0xFF, '#191A1B');
            this.draw_snake_segment(1);
        }

        this.draw_snake_segment(0);

        if (ateApple) {
            this.drop_apple();
        }

        if (this.snake_state.length >= this.board_width * this.board_height) {
            console.log("You win! Game over.");
            return false; // Gracefully stop the game
        }

        // We executed the first move, so remove it from the queue
        this.snake_dir.shift();

        if (this.snake_dir.length === 0) {
            let states = game.getter()
            const ai = new AI(states['height'],states['width'])
            ai.setup_board(states['ay'],states['ax'],states['by'],states['bx'],states['snake_state'])
            let moves = ai.solve()
            if (moves.length <= 0) {
                ai.setup_board(states['ay'],states['ax'],states['by'],states['bx'],states['snake_state'])
                moves = ai.solve(true)
            } else {
                this.canvas.style.filter = '';
            }
            game.set_snake_dir(moves)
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
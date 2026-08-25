const $ = (id) => document.getElementById(id);

class AI {
    constructor(height = 64, width = 64) {
        this.width=width
        this.height=height
        this.weight = 5;
        // this.weight = 1.975;
        this.cells = {}
        this.walls = {}
        this.solved = false
        this.canvas = $('canvas')
        this.ctx = this.canvas.getContext('2d');
        this.path = [];
        this.current_walls = {}
    }

    setup_board(ay = 32, ax = 32, by = 0, bx = 0, snake_state = undefined) {
        this.cells = {}
        this.path = []
        this.walls = {}
        this.solved = false
        this.ax=ax;
        this.ay=ay
        this.bx=bx
        this.by=by
        this.snake_state = snake_state
        let len = this.snake_state.length
        for (var i = 0;i<len;i++) {
            let sx = this.snake_state[i] >> 8
            let sy = this.snake_state[i] & 0xFF
            let ox = this.snake_state[i+1] >> 8
            let oy = this.snake_state[i+1] & 0xFF
            if (i==0) {
                this.cells[`${this.ay}-${this.ax}`] = {origin:`${oy}-${ox}`,g:0,h:0,explored:false,calculated:false};
                continue
            }
            this.walls[`${sy}-${sx}`] = {origin:`${oy}-${ox}`,g:Infinity,h:Infinity,explored:false,calculated:true};
        }
        this.cells[`${this.by}-${this.bx}`] = {origin:'',g:0,h:0,explored:true,calculated:false};
    }

    solve() {
        while (true) {
            let lowest_f = undefined
            let lowest_h = undefined
            let lowest_key = undefined
            let trapped = true
            Object.entries(this.cells).forEach(([key, value]) => {
                let g = value['g']
                let h = value['h']
                let f = g+(h*this.weight)
                if (value['explored']!=true) {
                    trapped = false
                    if (lowest_f == undefined) {
                        lowest_f = f
                        lowest_h = h
                        lowest_key = key
                    } else {
                        if (f<lowest_f) {
                            lowest_f = f
                            lowest_h = h
                            lowest_key = key
                        } else if(lowest_f == f && h<lowest_h) {
                            lowest_f = f
                            lowest_h = h
                            lowest_key = key
                        }
                    }
                }
            });
            if (trapped) {
                break
            } else {
                let y = parseInt(lowest_key.split('-')[0])
                let x = parseInt(lowest_key.split('-')[1])
                this.calculate_costs(x,y)
            }
            if (this.solved==true) {
                break
            }
        }
        return this.path
    }

    trace_path(x,y) {
        var tx = x;
        var ty = y;

        while (tx!=this.ax || ty!=this.ay) {
            // if (tx!=this.bx && ty!=this.by) {
                // this.draw_cell(tx,ty,'blue')
            // }
            let origin = this.cells[`${ty}-${tx}`]['origin']
            let ny = parseInt(origin.split('-')[0])
            let nx = parseInt(origin.split('-')[1])
            
            if(ty>ny) {
                this.path.unshift('down')
            } else if (ty<ny) {
                this.path.unshift('up')
            } else if (tx>nx) {
                this.path.unshift('right')
            } else {
                this.path.unshift('left')
            }

            ty = ny
            tx = nx
        }
    }

    calculate_costs(x,y) {
        const base_cost = this.cells[`${y}-${x}`]['g']
        let stop = false;
        let len = this.snake_state.length -1
        this.current_walls = {}
        console.log(len)
        let cy = y
        let cx = x
        for(let i=0;i<len;i++) {
            let oy = undefined
            let ox = undefined
            if (`${cy}-${cx}` in this.cells) {
                oy = this.cells[`${cy}-${cx}`]['origin'].split('-')[0]
                ox = this.cells[`${cy}-${cx}`]['origin'].split('-')[1]

                console.log(`${cy}-${cx}`)
                console.log(this.cells[`${cy}-${cx}`]['origin'])
            } else {
                console.log(`${cy}-${cx}`)
                console.log(this.walls)
                oy = this.walls[`${cy}-${cx}`]['origin'].split('-')[0]
                ox = this.walls[`${cy}-${cx}`]['origin'].split('-')[1]
            }
            this.current_walls[`${oy}-${ox}`] = {origin:``,g:Infinity,h:Infinity,explored:false,calculated:true};
            cy = oy
            cx = ox
        }
        // console.log(Object.keys(this.current_walls).length)
        for(let ny=-1;ny<=1;ny++) {
            if (y+ny<0 || y+ny>=this.height) continue;
            for(let nx=-1;nx<=1;nx++) {

                let cell_id = `${y+ny}-${x+nx}`;
                let new_g_cost = base_cost || 0;
                if (x+nx<0 || x+nx>=this.width) continue;
                if ((ny!=0 && nx!=0)) {
                    continue
                }
                if (cell_id in this.current_walls) {
                    continue
                }
                // if (cell_id in this.walls) {
                //     continue
                // }
                
                if (!this.cells[cell_id]) {
                    this.cells[cell_id] = {origin:`${y}-${x}`,g:0,h:0,explored:false};
                }

                // if (cell_id in this.walls) {
                if (cell_id in this.current_walls) {
                    new_g_cost += Infinity
                } else if (nx==0 || ny==0) {
                    new_g_cost += 10
                } else {
                    continue
                    // new_g_cost += 14
                }
                // check if reached the target cell
                if (y+ny==this.by && x+nx==this.bx) {
                    stop = true
                    this.solved = true;
                    this.cells[`${this.by}-${this.bx}`] = {origin:`${y}-${x}`,g:0,h:0,explored:true,calculated:false};
                    this.trace_path(this.bx,this.by);
                    break
                }
                // end
                const current_cost = this.cells[cell_id]['g']
                if ((current_cost!=0 && current_cost<new_g_cost) || this.cells[cell_id]['explored']==true || (ny==0 && nx==0)) {
                    continue
                }
                // set g cost
                this.cells[cell_id]['origin'] = `${y}-${x}`
                this.cells[cell_id]['g'] = new_g_cost
                // set h cost
                let new_h_cost = Math.trunc(Math.sqrt((Math.abs(x+nx - this.bx)*Math.abs(x+nx - this.bx))+(Math.abs(y+ny - this.by)*Math.abs(y+ny - this.by)))*10)
                this.cells[cell_id]['h'] = new_h_cost
                // set f cost
                let new_f_cost = new_g_cost + (new_h_cost*this.weight)
                this.cells[cell_id]['f'] = new_f_cost
                // if (!(cell_id in this.walls) && (ny+y!=this.ay || nx+x!=this.ax)) {
                if (!(cell_id in this.current_walls) && (ny+y!=this.ay || nx+x!=this.ax)) {
                    this.cells[cell_id]['calculated'] = true
                    // this.draw_cell(x+nx,y+ny,"#69C100")
                }
            }
        }
        this.cells[`${y}-${x}`]['explored'] = true
    }
    
    
    draw_cell(x, y, color) {
        this.ctx.fillStyle = color;
        this.ctx.fillRect(x * 10, y * 10, 10, 10);
    }
}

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
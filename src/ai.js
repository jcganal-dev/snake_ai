class AI {
    constructor(height = 20, width = 20) {
        this.width=width
        this.height=height
        this.weight = 0.7;
        this.cells = {}
        this.visited_cells = {}
        this.walls = {}
        this.solved = false
        this.canvas = $('canvas')
        this.ctx = this.canvas.getContext('2d');
        this.path = [];
        this.snake_len_thresh = (width*height)*0.4
    }

    setup_board(ay = 32, ax = 32, by = 0, bx = 0, snake_state = undefined) {
        this.cells = {}
        this.visited_cells = {}
        this.path = []
        this.walls = {}
        this.solved = false
        this.ax=ax;
        this.ay=ay
        this.bx=bx
        this.by=by
        this.snake_state = snake_state
        let len = this.snake_state.length
        for (var i = 0;i<len-1;i++) {
            let sx = this.snake_state[i] >> 8
            let sy = this.snake_state[i] & 0xFF
            let ox = (i + 1 < len) ? (this.snake_state[i+1] >> 8) : sx;
            let oy = (i + 1 < len) ? (this.snake_state[i+1] & 0xFF) : sy;
            if (i==0) {
                this.cells[`${this.ay}-${this.ax}`] = {origin:`${oy}-${ox}`,g:0,h:0,visited:false};
                continue
            }
            this.walls[`${sy}-${sx}`] = {origin:`${oy}-${ox}`,g:Infinity,h:Infinity,visited:false};
        }
    }

    can_reach_tail(start_x, start_y, current_walls, simulated_tail_x, simulated_tail_y) {
        if (!this.snake_state || this.snake_state.length === 0) return true;
        let tail = this.snake_state[this.snake_state.length - 1];
        let targetx = simulated_tail_x !== undefined ? simulated_tail_x : (tail >> 8);
        let targety = simulated_tail_y !== undefined ? simulated_tail_y : (tail & 0xFF);
        
        let visited = new Set();
        let queue = [{x: start_x, y: start_y}];
        visited.add(`${start_y}-${start_x}`);
        
        const neighbors = [
            {ny:-1,nx:0},
            {ny:+1,nx:0},
            {ny:0,nx:-1},
            {ny:0,nx:+1},
        ];
        
        while (queue.length > 0) {
            let curr = queue.shift();
            let x = curr.x;
            let y = curr.y;
            
            if (x === targetx && y === targety) return true;
            
            for (let i = 0; i < neighbors.length; i++) {
                let nx = x + neighbors[i].nx;
                let ny = y + neighbors[i].ny;
                
                if (nx < 0 || nx >= this.width || ny < 0 || ny >= this.height) continue;
                
                let cell_id = `${ny}-${nx}`;
                if (visited.has(cell_id)) continue;
                // Exclude target from wall check so it can be reached
                if (cell_id in current_walls && !(nx === targetx && ny === targety)) continue;
                
                visited.add(cell_id);
                queue.push({x: nx, y: ny});
            }
        }
        
        return false;
    }

    solve(survive=false,targetx=this.bx,targety=this.by) {
        while (true) {
            let lowest_f = undefined
            let lowest_h = undefined
            let lowest_key = undefined
            let trapped = true
            Object.entries(this.cells).forEach(([key, value]) => {
                let g = value['g']
                let h = value['h']*this.weight
                let f = g+h
                trapped = false
                if (lowest_f == undefined) {
                    lowest_f = f
                    lowest_h = h
                    lowest_key = key
                } else {
                    let cond1 = survive||this.snake_state.length>this.snake_len_thresh?f>=lowest_f:f<lowest_f 
                    let cond2 = survive||this.snake_state.length>this.snake_len_thresh?h>=lowest_h:h<lowest_h 
                    if (cond1) {
                        lowest_f = f
                        lowest_h = h
                        lowest_key = key
                    } else if(lowest_f == f && cond2) {
                        lowest_f = f
                        lowest_h = h
                        lowest_key = key
                    }
                }
            });
            if (trapped) {
                break
            } else {
                let y = parseInt(lowest_key.split('-')[0])
                let x = parseInt(lowest_key.split('-')[1])
                
                // If we popped the target cell, we found the path! 
                // This is needed when early exit is disabled (e.g. length > thresh)
                if (!survive && x === targetx && y === targety) {
                    this.solved = true;
                    this.visited_cells[`${y}-${x}`] = this.cells[`${y}-${x}`];
                    this.trace_path(x, y, false);
                    break;
                }
                
                let len = this.snake_state.length;
                let current_walls = {}
                let cy = y
                let cx = x
                current_walls[`${cy}-${cx}`] = {origin:``,g:Infinity,h:Infinity};
                
                let simulated_tail_y = cy;
                let simulated_tail_x = cx;

                for(let i=0;i<len-1;i++) {
                    let oy = undefined
                    let ox = undefined
                    if (`${cy}-${cx}` in this.cells) {
                        oy = this.cells[`${cy}-${cx}`]['origin'].split('-')[0]
                        ox = this.cells[`${cy}-${cx}`]['origin'].split('-')[1]
                    } 
                    else if (`${cy}-${cx}` in this.visited_cells) {
                        oy = this.visited_cells[`${cy}-${cx}`]['origin'].split('-')[0]
                        ox = this.visited_cells[`${cy}-${cx}`]['origin'].split('-')[1]
                    } 
                    else {
                        oy = this.walls[`${cy}-${cx}`]['origin'].split('-')[0]
                        ox = this.walls[`${cy}-${cx}`]['origin'].split('-')[1]
                    }
                    current_walls[`${oy}-${ox}`] = {origin:``,g:Infinity,h:Infinity};
                    cy = parseInt(oy)
                    cx = parseInt(ox)
                    simulated_tail_y = cy;
                    simulated_tail_x = cx;
                }

                // Remove the tail since it will move out when the snake moves to this cell
                delete current_walls[`${simulated_tail_y}-${simulated_tail_x}`];

                this.calculate_costs(x,y,current_walls,targetx,targety,survive, simulated_tail_x, simulated_tail_y)
            }
            if (this.solved==true) {
                break
            }
        }
        if (survive) {
            let max_g = -1;
            let highest_key = undefined;
            Object.entries(this.visited_cells).forEach(([key, value]) => {
                let new_g = value['g']
                if (new_g>max_g) {
                    max_g = new_g;
                    highest_key = key
                }
            });
            let ty = highest_key.split('-')[0]
            let tx = highest_key.split('-')[1]
            console.log(max_g)
            console.log(this.visited_cells)
            // this.draw_cell(tx,ty,'white')
            this.trace_path(tx,ty,true)
        }
        return this.path;
    }

    calculate_costs(x,y,current_walls,targetx,targety,survive=false, simulated_tail_x, simulated_tail_y) {
        const base_cost = this.cells[`${y}-${x}`]['g']
        
        const neighbors = [
            {ny:-1,nx:0},
            {ny:+1,nx:0},
            {ny:0,nx:-1},
            {ny:0,nx:+1},
        ]

        for (let i =0;i<neighbors.length;i++) {
            let neighbor = neighbors[i]
            let ny = neighbor['ny']
            let nx = neighbor['nx']
            if (y+ny<0 || y+ny>=this.height) continue;
            let cell_id = `${y+ny}-${x+nx}`;
            let new_g_cost = base_cost || 0;
            
            if (x+nx<0 || x+nx>=this.width) continue;
            if (cell_id in this.visited_cells) continue;
            if ((ny!=0 && nx!=0)) continue;
            if (cell_id in current_walls) continue;
            if (survive==false && !this.can_reach_tail(x + nx, y + ny, current_walls, simulated_tail_x, simulated_tail_y)) {
                continue;
            }

            if (!this.cells[cell_id]) {
                this.cells[cell_id] = {origin:`${y}-${x}`,g:0,h:0};
            }
            
            new_g_cost += 10
            // Disable early exit if snake is long, so we find the longest route to the apple
            if (!survive && this.snake_state.length <= this.snake_len_thresh && y+ny==targety && x+nx==targetx) {
                this.solved = true;
                this.visited_cells[`${targety}-${targetx}`] = {origin:`${y}-${x}`,g:0,h:0};
                this.visited_cells[`${y}-${x}`] = this.cells[`${y}-${x}`]
                this.trace_path(targetx,targety,survive);
                return;
            }
            const current_cost = this.cells[cell_id]['g']
            if ((current_cost!=0) && this.snake_state.length<=this.snake_len_thresh) {
                continue
            }
            
            // set costs
            this.cells[cell_id]['origin'] = `${y}-${x}`
            this.cells[cell_id]['g'] = new_g_cost
            let new_h_cost = (Math.abs(x + nx - targetx) + Math.abs(y + ny - targety)) * 10;
            if (survive||this.snake_state.length>this.snake_len_thresh) {
                new_h_cost = Math.trunc(Math.sqrt((Math.abs(x+nx - targetx)*Math.abs(x+nx - targetx))+(Math.abs(y+ny - targety)*Math.abs(y+ny - targety)))*10);
            } 
            this.cells[cell_id]['h'] = new_h_cost
            this.cells[cell_id]['f'] = new_g_cost + (this.cells[cell_id]['h']*this.weight)
        }
        this.visited_cells[`${y}-${x}`] = this.cells[`${y}-${x}`]
        delete this.cells[`${y}-${x}`]
    }

    trace_path(x,y) {
        var tx = x;
        var ty = y;

        while (tx!=this.ax || ty!=this.ay) {
            let origin = this.visited_cells[`${ty}-${tx}`]['origin']
            if (!origin) break; // Safety check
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
    
    draw_cell(x, y, color) {
        this.ctx.fillStyle = color;
        const cellW = this.canvas.width / this.width;
        const cellH = this.canvas.height / this.height;
        this.ctx.fillRect(x * cellW, y * cellH, cellW, cellH);
    }
}
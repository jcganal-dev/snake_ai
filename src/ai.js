class AI {
    constructor(height = 64, width = 64) {
        this.width=width
        this.height=height
        // this.weight = 5;
        this.weight = 1.975;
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
        let cy = y
        let cx = x
        for(let i=0;i<len;i++) {
            let oy = undefined
            let ox = undefined
            if (`${cy}-${cx}` in this.cells) {
                oy = this.cells[`${cy}-${cx}`]['origin'].split('-')[0]
                ox = this.cells[`${cy}-${cx}`]['origin'].split('-')[1]
            } else {
                oy = this.walls[`${cy}-${cx}`]['origin'].split('-')[0]
                ox = this.walls[`${cy}-${cx}`]['origin'].split('-')[1]
            }
            this.current_walls[`${oy}-${ox}`] = {origin:``,g:Infinity,h:Infinity,explored:false,calculated:true};
            cy = oy
            cx = ox
        }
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
                if (!(cell_id in this.current_walls) && (ny+y!=this.ay || nx+x!=this.ax)) {
                    this.cells[cell_id]['calculated'] = true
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
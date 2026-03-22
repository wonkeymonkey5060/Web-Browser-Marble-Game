function init() {
  // Set up canvas
  canvas = document.getElementById('Canvas');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  // Set up WebGL context
  gl = canvas.getContext('webgl');
  gl.viewport(0, 0, canvas.width, canvas.height);
  
  // Clear the canvas
  gl.clearColor(0.2, 0.7, 9.5, 1.0);
  gl.enable(gl.DEPTH_TEST);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
}


function isPowerOfTwo(value) {
  return (value & (value - 1)) === 0;
}

class Game {
  constructor() {
    this.FPS = 60;

    //load shader program and store it in a variable
    this.vertex_shader_src = document.getElementById('vertex_shader').innerHTML;
    this.fragment_shader_src = document.getElementById('fragment_shader').innerHTML;
    this.shaderProgram = this.loadProgram(this.vertex_shader_src, this.fragment_shader_src);
    gl.useProgram(this.shaderProgram);

    // list of entities in world
    this.world = [
      new Entity(new CustomMesh("models/sphere/cube.obj"), [-50, -2, -54], [0, 0, 0], [100, 1, 100], 'gfx/gray_tiles.png', [0.015,0.015]), 
      new Entity(new CustomMesh("models/tree.obj"), [2, 2, -5], [0, 45, 0], [1, 1, 1], 'gfx/tree.png', [1,1])
      
      ];
    // Set up perspective projection matrix
    this.FOVY = 70;
    this.ASPECT_RATIO = canvas.width / canvas.height;
    this.NEAR = 0.1;
    this.FAR = 100;
    this.perspectiveMatrix = createPerspective(this.FOVY, this.ASPECT_RATIO, this.NEAR, this.FAR);
    this.projectionUniform = gl.getUniformLocation(this.shaderProgram, 'projection');
    gl.uniformMatrix4fv(this.projectionUniform, false, this.perspectiveMatrix);
    
    // set up framecounter
    this.clock = new FrameCounter();

    // create camera object
    this.camera = new Camera([0,0,5], [-45,0,0]);

    this.player = new Player();

    this.dummies = [];

    document.addEventListener('keydown', (event) => {
    if (this.player.movement_keys.includes(event.key)){
          this.player.keys = this.player.keys.filter(key => key !== event.key);  // Prevent duplicates
          this.player.keys.push(event.key);
        }
    
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    document.addEventListener('keyup', (event) => {
      this.player.keys = this.player.keys.filter(key => key !== event.key);  // Prevent duplicates
    });
    console.log(this.dtimeLoc);
    this.warpLoc = gl.getUniformLocation(this.shaderProgram, 'warp');


    this.testCylinder = new CylinderCollider([2.025, 0, -5], 0.21, 0.75);
  
    this.player.enterServer();


    socket.onmessage = (event) => {

        const data = JSON.parse(event.data);
        if (data.type == "id"){
          this.player.assignId(data.id);
        }
        if (data.type == "playerdata"){
          this.updateDummies(data.players, data.ts);
        }
    };
  }
  updateDummies(playerdata, sts){
    console.log(playerdata);
    let ts = new Date().getTime();
    let elap = (ts-sts)*0.2;
    playerdata.forEach((player, index) => {
      let dummy = this.dummies.find(dummy => dummy.id == player.id);
      if ( dummy ){

        dummy.lerp(
       [player.position[0] - (player.velocity[0]*(elap/16)),
        player.position[1] - (player.velocity[1]*(elap/16)),
        player.position[2] - (player.velocity[2]*(elap/16))
        ]);
        dummy.velocity = player.velocity;
      }
      else {
        this.dummies.push(new Dummy(player.id, player.position, player.velocity));
      }
    });
    this.dummies = this.dummies.filter(dummy => 
      playerdata.find(p => p.id === dummy.id)
    );
  }
  loadProgram(vertex_src, fragment_src) {
    const vertex_shader = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vertex_shader, vertex_src);
    gl.compileShader(vertex_shader);
    if (!gl.getShaderParameter(vertex_shader, gl.COMPILE_STATUS)) {
      console.error("Vertex shader compile error:", gl.getShaderInfoLog(vertex_shader));
      return null;
    }

    const fragment_shader = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fragment_shader, fragment_src);
    gl.compileShader(fragment_shader);
    if (!gl.getShaderParameter(fragment_shader, gl.COMPILE_STATUS)) {
      console.error("Fragment shader compile error:", gl.getShaderInfoLog(fragment_shader));
      return null;
    }

    const shaderProgram = gl.createProgram();
    gl.attachShader(shaderProgram, vertex_shader);
    gl.attachShader(shaderProgram, fragment_shader);
    gl.linkProgram(shaderProgram);

    if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) {
      console.error("Shader program linking error:", gl.getProgramInfoLog(shaderProgram));
      return null;
    }

  return shaderProgram;
}

  mainLoop() {
    this.clock.tick();
    this.camera.update();
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.shaderProgram);
    this.world.forEach((entity, index) => {
      if (index == 0){
        gl.uniform1i(this.warpLoc, 0);
        entity.draw();
        gl.uniform1i(this.warpLoc, 1);
      }
      else {
        entity.draw();
      }
    });
   
    this.player.move(this.clock.fps, this.testCylinder);
    this.player.draw();

    console.log("Dummies count:", this.dummies.length);
    this.dummies.forEach(dummy => {
      dummy.move(this.clock.fps);
      dummy.draw();}
      );

    this.camera.position = [this.player.position[0]-this.camera.directionVec[0]*8, this.player.position[1]-this.camera.directionVec[1]*8, this.player.position[2]-this.camera.directionVec[2]*8];
    //this.world[1].rotation[1] += 1 * (60 / this.clock.fps)
    
  }
}

class Camera{
  constructor(position, rotation){
    this.position = position;
    this.rotation = rotation;

    this.viewMatrix = createView(this.position, this.rotation);
  }
  update(directionvec){
    const program = gl.getParameter(gl.CURRENT_PROGRAM);

    let [rx, ry, rz] = this.rotation;
    // convert to radians
    rx *= Math.PI / 180;
    ry *= Math.PI / 180;
    // rz is ignored

    // forward direction vector
    const dirX = Math.cos(rx) * Math.sin(ry);
    const dirY = Math.sin(rx);
    const dirZ = -Math.cos(rx) * Math.cos(ry);

    this.directionVec = [dirX, dirY, dirZ];    

    this.viewMatrix = createView(this.position, this.rotation);
    const viewMatrixLocation = gl.getUniformLocation(program, 'view');
    gl.uniformMatrix4fv(viewMatrixLocation, false, this.viewMatrix);
    
  }
}

class Player{
  constructor(){
    this.keys = [];
    this.movement_keys = ['w', 'a', 's', 'd'];
    this.position = [0,0,0];
    this.velocity = [0,0,0];
    this.rotation = [0,0];
    let [rx, ry] = this.rotation;

    // convert to radians
    rx *= Math.PI / 180;
    ry *= Math.PI / 180;

    // direction vector
    let dirX = Math.sin(ry); //* Math.cos(rx);
    let dirY = 0; //Math.sin(rx);
    let dirZ = -Math.cos(ry); //* Math.cos(rx);

    this.forwardVec = [dirX, dirY, dirZ];

    // direction vector
    dirX = Math.cos(rx) * Math.sin(ry);
    dirY = Math.sin(rx);
    dirZ = -Math.cos(rx) * Math.cos(ry);

    this.directionVec = [dirX, dirY, dirZ];   

    ry = this.rotation[1];

    // convert to radians
    ry += 90;
    ry *= Math.PI / 180;

    // direction vector
    dirX = Math.sin(ry); //* Math.cos(rx);
    dirY = 0; //Math.sin(rx);
    dirZ = -Math.cos(ry); //* Math.cos(rx);

    this.rightVec = [dirX, dirY, dirZ];

    

     

    
    this.rotation = [0,0];
    this.framecounter = 0;
    this.entity = new Entity(
      new CustomMesh("models/sphere/sphere.obj"),
      [0, 0, -4],
      [0, 0, 0],
      [1, 1, 1],
      'gfx/test_texture.png',
      [1, 1], 
      true // useQuaternion = true
    );

    this.collider = new CylinderCollider(this.position, 1, 1);

    this.forward = false;
    this.backward = false;
    this.right = false;
    this.left = false;
    this.forwardAcceleration = 0.0023;
    this.rightAcceleration = 0.0023;
    this.id = 20



  }  
  enterServer(){
    const data = {type: "join"};
    socket.send(JSON.stringify(data));
  }
  assignId(id){
    this.id = id;
    console.log(`You were assigned an id of: ${this.id}`)
  }
  move(fps, collider){
    this.forward = false;
    this.backward = false;
    this.right = false;
    this.left = false;
    this.keys.forEach((key) => {
      if (key == 'w'){
        this.forward = true;
        this.backward = false;
      }
      if (key == 's'){
        this.forward = false;
        this.backward = true;
      }
      if (key == 'a'){
        this.right = false;
        this.left = true;
      }
      if (key == 'd'){
        this.right = true;
        this.left = false;
      }
    });


    let [rx, ry] = this.rotation;

    // convert to radians
    rx *= Math.PI / 180;
    ry *= Math.PI / 180;

    // direction vector
    let dirX = Math.sin(ry); //* Math.cos(rx);
    let dirY = 0; //Math.sin(rx);
    let dirZ = -Math.cos(ry); //* Math.cos(rx);

    this.forwardVec = [dirX, dirY, dirZ];

    // direction vector
    dirX = Math.cos(rx) * Math.sin(ry);
    dirY = Math.sin(rx);
    dirZ = -Math.cos(rx) * Math.cos(ry);

    this.directionVec = [dirX, dirY, dirZ];   

    ry = this.rotation[1];

    // convert to radians
    ry += 90;
    ry *= Math.PI / 180;

    // direction vector
    dirX = Math.sin(ry); //* Math.cos(rx);
    dirY = 0; //Math.sin(rx);
    dirZ = -Math.cos(ry); //* Math.cos(rx);

    this.rightVec = [dirX, dirY, dirZ];


    if (this.forward == true){ 
      this.velocity[0] += this.forwardVec[0] * this.forwardAcceleration;
      this.velocity[2] += this.forwardVec[2] * this.forwardAcceleration;
    }
    if (this.backward == true){ 
      this.velocity[0] += this.forwardVec[0] * -this.forwardAcceleration;
      this.velocity[2] += this.forwardVec[2] * -this.forwardAcceleration;
    }
    if (this.right == true){ 
      this.velocity[0] += this.rightVec[0] * this.rightAcceleration;
      this.velocity[2] += this.rightVec[2] * this.rightAcceleration;
    }
    if (this.left == true){ 
      this.velocity[0] += this.rightVec[0] * -this.rightAcceleration;
      this.velocity[2] += this.rightVec[2] * -this.rightAcceleration;
    }
    this.position[2] += this.velocity[2] * (60/fps);
    this.collider.position = this.position;
    this.position[0] += this.velocity[0] * (60/fps);
    if (this.collider.collideWithCylinder(collider)){
      this.resolveCylinderCollision(collider)

    }
    const data = {type: "playerdata", position: this.position, velocity: this.velocity};
    socket.send(JSON.stringify(data));

    var diameter = (this.entity.scale[0] + this.entity.scale[1] + this.entity.scale[2])/3;

    
    this.velocity[0] /= 1.01;
    this.velocity[2] /= 1.01;

    if (Math.abs(this.velocity[0]) < 0.0001){
      this.velocity[0] = 0;
    }
    if (Math.abs(this.velocity[2]) < 0.0001){
      this.velocity[2] = 0;
    }

    const angleX = this.velocity[2] * diameter * (60 / fps);
    const angleZ = this.velocity[0] * diameter * (-60 / fps);

    // Rotation around world X and Z axes
    const rotQuatX = quatFromAxisAngle([1, 0, 0], angleX);
    const rotQuatZ = quatFromAxisAngle([0, 0, 1], angleZ);

    // Combine new rotation into entity's current quaternion
    this.entity.rotationQuat = quatMultiply(rotQuatZ, this.entity.rotationQuat);
    this.entity.rotationQuat = quatMultiply(rotQuatX, this.entity.rotationQuat);




    this.entity.position = this.position;
    this.collider.position = this.position;
    

  }
  resolveCylinderCollision(cylinder){
    let y = cylinder.position[2]-this.collider.position[2];
    let x = cylinder.position[0]-this.collider.position[0];

    let angle = Math.atan2(y, x);

    let rsum = this.collider.radius+cylinder.radius;
    rsum -= Math.sqrt(Math.abs(x)*Math.abs(x) + Math.abs(y)*Math.abs(y))

    this.position[2] -= Math.sin(angle)*rsum;
    this.position[0] -= Math.cos(angle)*rsum;

    let normal = [Math.cos(angle), Math.sin(angle)];

    let dot = this.velocity[0] * normal[0] + this.velocity[2] * normal[1];


    this.velocity[0] -= (this.velocity[0] * Math.cos(angle) + this.velocity[2] * Math.sin(angle)) * Math.cos(angle);
    this.velocity[2] -= (this.velocity[0] * Math.cos(angle) + this.velocity[2] * Math.sin(angle)) * Math.sin(angle);
  }
  draw(){
    this.entity.draw();
  }
  keyPress(key){
    var a = 0;
  }
  keyRelease(key){
    this.keys.push(key);
  }
}


class Dummy{
  constructor(id, position, velocity){
    this.id = id;
    this.position = position;
    this.velocity = velocity;
    this.entity = new Entity(
        new CustomMesh("models/sphere/sphere.obj"),
        this.position,
        [0, 0, 0],
        [1, 1, 1],
        'gfx/test_texture.png',
        [1, 1], 
        false // useQuaternion = true
      );
  this.lerpCount = 0;
  this.lerpFactor = [0.0, 0.0, 0.0];
  this.lerpDirection = [0.0, 0.0]
  }
  lerp(target) {
    let dx = target[0] - this.position[0];
    let dy = target[1] - this.position[1];
    let dz = target[2] - this.position[2];

    let dist = Math.sqrt(dx*dx + dy*dy + dz*dz);

    this.lerpCount = Math.min(20, Math.max(4, Math.floor(dist * 0.5 + 8)));

    this.lerpFactor = [dx / this.lerpCount, dy / this.lerpCount, dz / this.lerpCount];

    let lenXZ = Math.hypot(dx, dz);
    if (lenXZ > 1e-8) {
        this.lerpDirection = [dx / lenXZ, dz / lenXZ];
    } else {
        this.lerpDirection = [0, 0];
  }
}

  draw(){
    if (this.lerpCount > 0){
      this.position[0] += this.lerpFactor[0];
      this.position[1] += this.lerpFactor[1];
      this.position[2] += this.lerpFactor[2];
      this.lerpCount -= 1
    }
    this.entity.position = this.position;
    this.entity.draw();
  }
  move(fps){
    this.position[2] += this.velocity[2] * (60/fps);
    this.position[1] += this.velocity[1] * (60/fps);
    this.position[0] += this.velocity[0] * (60/fps);

    //this.velocity[0] *= 0.95; 
    //this.velocity[2] *= 0.95;


    
  }
}


function deg(radians) {
    return radians * (180 / Math.PI);
}

function closestPointOnTriangle(P, A, B, C) {
    const AB = subtract(B, A);
    const AC = subtract(C, A);
    const AP = subtract(P, A);

    const d1 = dot(AB, AP);
    const d2 = dot(AC, AP);
    if (d1 <= 0 && d2 <= 0) return A;

    const BP = subtract(P, B);
    const d3 = dot(AB, BP);
    const d4 = dot(AC, BP);
    if (d3 >= 0 && d4 <= d3) return B;

    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) {
        const v = d1 / (d1 - d3);
        return add(A, scale(AB, v));
    }

    const CP = subtract(P, C);
    const d5 = dot(AB, CP);
    const d6 = dot(AC, CP);
    if (d6 >= 0 && d5 <= d6) return C;

    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) {
        const w = d2 / (d2 - d6);
        return add(A, scale(AC, w));
    }

    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) {
        const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
        return add(B, scale(subtract(C, B), w));
    }

    // Inside face region
    const denom = 1 / (va + vb + vc);
    const v = vb * denom;
    const w = vc * denom;
    return add(add(A, scale(AB, v)), scale(AC, w));
}

function subtract(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function add(a, b) {
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function scale(v, s) {
    return [v[0] * s, v[1] * s, v[2] * s];
}

function dot(a, b) {
    return a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
}

function cross(a, b) {
    return [
        a[1]*b[2] - a[2]*b[1],
        a[2]*b[0] - a[0]*b[2],
        a[0]*b[1] - a[1]*b[0]
    ];
}

function lengthSquared(v) {
    return dot(v, v);
}

function length(v) {
    return Math.sqrt(lengthSquared(v));
}

function normalize(v) {
    const len = length(v);
    return len > 0 ? scale(v, 1 / len) : [0, 0, 0];
}


function circleRectCollision(cx, cy, r, rx, ry, rw, rh) {
  // rx, ry = top-left of rectangle
  // rw = width of rectangle
  // rh = height of rectangle
  // find the closest point on the rectangle to the circle center -> "p"
  let px = cx;
  if (px < rx)        px = rx;
  else if (px > rx + rw) px = rx + rw;

  let py = cy;
  if (py < ry)        py = ry;
  else if (py > ry + rh) py = ry + rh;

  // check the squared distance to the circle center
  const dx = cx - px;
  const dy = cy - py;
  return dx * dx + dy * dy <= r * r;
}

function circleCircleCollision(c1, c2, r1, r2) {
  let dx = c2[0] - c1[0];
  let dy = c2[1] - c1[1];
  let rt = r1 + r2;
  let collision = false;
  if (dx*dx + dy*dy < rt*rt){
    collision = true;
  }
  return collision;
  
}

class CylinderCollider{
  constructor(position, radius, height){
    this.position = position;
    this.radius = radius;
    this.height = height;
  }
  collideWithBox(box){
    let xzcollision = circleRectCollision(this.position[0], this.position[2],
                                      this.radius,
                                      box.position[0]-box.size[0]/2, box.position[2]-box.size[2]/2,
                                      box.size[0], box.size[2]);

    const boxHalfHeight = box.size[1] / 2;
    const boxY = box.position[1];

    const cylTop = this.position[1] + this.height / 2;
    const cylBottom = this.position[1] - this.height / 2;

    const boxTop = boxY + boxHalfHeight;
    const boxBottom = boxY - boxHalfHeight;

    const ycollision = cylBottom < boxTop && cylTop > boxBottom;




    return (xzcollision && ycollision);
  }
  collideWithCylinder(cylinder){
    let xzcollision = circleCircleCollision([this.position[0], this.position[2]],
                                      [cylinder.position[0], cylinder.position[2]],
                                      this.radius,
                                      cylinder.radius);
    
    
    const selfTop = this.position[1] + this.height / 2;
    const selfBottom = this.position[1] - this.height / 2;
    
    const cylTop = cylinder.position[1] + cylinder.height / 2;
    const cylBottom = cylinder.position[1] - this.height / 2;
    
    const ycollision = selfBottom < cylTop && selfTop > cylBottom;
  return xzcollision;
  }
}

class BoxCollider{
  constructor(position, size){
    this.position = position;
    this.size = size;
  }
}




class FrameCounter{
  constructor(){
    this.lastTick = new Date();
    this.currentTick = new Date();
    if ((this.currentTick.getTime()-this.lastTick.getTime()) > 0){
      this.fps = 1000/(this.currentTick.getTime()-this.lastTick.getTime());
    }
    else{
      this.fps = 1000;
    }
  }
  tick(){
    this.lastTick = this.currentTick;
    this.currentTick = new Date();
    if ((this.currentTick.getTime()-this.lastTick.getTime()) > 0){
      this.fps = 1000/(this.currentTick.getTime()-this.lastTick.getTime());
    }
    else{
      this.fps = 1000;
    }
  }
}

function startWebSocket() {
    // Replace with your Cloudflare temporary URL or localhost for testing
    var socket = new WebSocket("wss://gameserver.savekingdaka.com/");

    socket.onopen = () => {
        console.log("Connected to server!");
        socket.send("Hello server!");
    };

    socket.onmessage = (event) => {
        console.log("Received:", event.data);
        // You can update your game state here
    };

    socket.onclose = () => {
        console.log("Disconnected from server");
        // Optional: try to reconnect after a delay
        setTimeout(startWebSocket, 3000);
    };

    socket.onerror = (error) => {
        console.error("WebSocket error:", error);
    };

    return socket;
}

// Start the connection
const socket = startWebSocket();


init();

socket.onopen = () => {
    var game = new Game();
    setInterval(game.mainLoop.bind(game), 16);
};




<!DOCTYPE html>
<html lang=en>
  <body>
    <canvas id="Canvas" width="200px" height="200px" style="background:#eeeeee; margin:0; padding:0; position:absolute; top:0; left:0">
    <title> Rolling Game </title>
    
  </body>
</html>
<script id='vertex_shader' type="x-shader/x-vertex">
attribute vec3 position;
attribute vec2 v_texture_coordinates;
uniform mat4 projection;
uniform mat4 model;
uniform mat4 view;
varying highp vec2 f_texture_coordinates;
varying highp vec3 f_pos;
precision mediump float;


void main(){
  
  gl_Position = projection * view * model * vec4(position, 1.0);
  f_texture_coordinates = v_texture_coordinates;
  f_pos = position.xyz;
}

</script>
<script id='fragment_shader' type="x-shader/x-fragment">
uniform sampler2D u_texture;
uniform highp vec2 texscale;
varying highp vec2 f_texture_coordinates;
precision mediump float;
varying highp vec3 f_pos;


  
void main() {
    gl_FragColor = texture2D(u_texture, (vec2(f_texture_coordinates/texscale)));
}
</script>
<?php
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Pragma: no-cache");
header("Expires: 0");
?>
<?php
  $files = array(
    'objLoader', 
    'matrixFunctions',
    'graphics'
  );

  $timestamp = time();
  foreach ($files as $file) {
    echo "<script src='";
    echo $file;
    echo ".js?timestamp=";
    echo $timestamp;
    echo "'></script>";
  }

?>

<script src='main.js'></script>
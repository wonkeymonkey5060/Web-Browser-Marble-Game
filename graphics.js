
class Material {
  constructor(imageSrc, callback) {
    this.texture = gl.createTexture();
    this.textureLoaded = false;
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    this.textureUniform = gl.getUniformLocation(program, 'u_texture');
    
    const image = new Image();
    image.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      

      const ext = gl.getExtension('EXT_texture_filter_anisotropic');
      if (ext) {
        const max = gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
        gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, max);
      }
      
      // Generate mipmaps if the texture is power-of-two
      if (isPowerOfTwo(image.width) && isPowerOfTwo(image.height)) {
        gl.generateMipmap(gl.TEXTURE_2D);
      }

      this.textureLoaded = true;
      if (callback) callback(); // Call callback once texture is loaded
    };
    image.src = imageSrc;
  }

  use() {
    if (this.textureLoaded) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      const program = gl.getParameter(gl.CURRENT_PROGRAM);
      gl.uniform1i(this.textureUniform, 0);
    }
  }
}


class Entity {
  constructor(mesh, position, rotation, scale, texture_src, texscale = [1, 1], useQuaternion = false) {
    this.mesh = mesh;
    this.position = position;
    this.rotation = rotation; // Euler rotation in degrees
    this.rotationQuat = [0, 0, 0, 1]; // Identity quaternion
    this.useQuaternion = useQuaternion;

    this.scale = scale;
    this.texture_src = texture_src;
    this.material = new Material(this.texture_src);
    this.texscale = texscale;
  }

  draw() {
    if (this.material.textureLoaded) {
      this.mesh.prepare();
      this.material.use();
      const program = gl.getParameter(gl.CURRENT_PROGRAM);

      const model = this.useQuaternion
        ? createModelWithQuaternion(this.scale, this.rotationQuat, this.position)
        : createModel(this.scale, this.rotation, this.position);

      const modelUniform = gl.getUniformLocation(program, 'model');
      const texscaleUniform = gl.getUniformLocation(program, 'texscale');

      gl.uniformMatrix4fv(modelUniform, false, model);
      gl.uniform2fv(texscaleUniform, this.texscale);

      gl.drawElements(gl.TRIANGLES, this.mesh.num_vertices, gl.UNSIGNED_SHORT, 0);
    }
  }
}

class Portal {    // Will finish.  Not Functional.
  constructor(mesh, position, rotation, scale) {
    this.mesh = mesh;
    this.position = position;
    this.rotation = rotation;
    this.scale = scale;
  }

  draw() {
    this.mesh.prepare();

    const program = gl.getParameter(gl.CURRENT_PROGRAM);

    const model = createModel(this.scale, this.rotation, this.position);

    const modelUniform = gl.getUniformLocation(program, 'model');

    gl.uniformMatrix4fv(modelUniform, false, model);

    gl.drawElements(gl.TRIANGLES, this.mesh.num_vertices, gl.UNSIGNED_SHORT, 0);

  }
}


class CustomMesh {
  constructor(model_src) {
    this.information = loadOBJ(model_src);
    
    this.vertex_positions = this.information.positions;
    this.texture_coordinates = this.information.texcoords;
    this.num_vertices = this.information.vertexCount;
    this.indices = new Uint16Array(this.information.indices);

    // Set up buffers for the mesh
    this.vertex_positions_buffer_object = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertex_positions_buffer_object);
    gl.bufferData(gl.ARRAY_BUFFER, this.vertex_positions, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    this.texture_coordinates_buffer_object = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.texture_coordinates_buffer_object);
    gl.bufferData(gl.ARRAY_BUFFER, this.texture_coordinates, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    
    this.indices_buffer_object = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices_buffer_object);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.indices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    console.log('Index Count:', this.indices.length);
  }

  prepare() {
      const program = gl.getParameter(gl.CURRENT_PROGRAM);
      
      // Bind vertex positions buffer and set up position attribute
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vertex_positions_buffer_object);
      const vertex_positions_attrib_location = gl.getAttribLocation(program, 'position');
      gl.vertexAttribPointer(vertex_positions_attrib_location, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(vertex_positions_attrib_location);

      // *** Bind the texture coordinate buffer for UV data ***
      gl.bindBuffer(gl.ARRAY_BUFFER, this.texture_coordinates_buffer_object);
      const texture_coordinates_attrib_location = gl.getAttribLocation(program, 'v_texture_coordinates');
      gl.vertexAttribPointer(texture_coordinates_attrib_location, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(texture_coordinates_attrib_location);

      // Bind indices buffer
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices_buffer_object);
  }
}

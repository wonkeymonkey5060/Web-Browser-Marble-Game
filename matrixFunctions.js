

function createPerspective(fovY, aspect, near, far) {
    const f = 1.0 / Math.tan(fovY / 2);
    const range = near - far;

    return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) / range, -1,
        0, 0, (2 * far * near) / range, 0
    ]);
}

function createView(cameraPosition, cameraRotation) {
    // Convert degrees to radians and invert the angles (for the inverse rotation)
    const radians = cameraRotation.map(deg => -deg * Math.PI / 180);

    // Compute sine and cosine for each rotation axis
    const cosX = Math.cos(radians[0]);
    const sinX = Math.sin(radians[0]);
    const cosY = Math.cos(radians[1]);
    const sinY = Math.sin(radians[1]);
    const cosZ = Math.cos(radians[2]);
    const sinZ = Math.sin(radians[2]);

    // Create a rotation matrix.
    // The rotation order here is Z, then Y, then X (Rz * Ry * Rx)
    const rotationMatrix = new Float32Array(16);
    rotationMatrix.set([
        cosY * cosZ,                           cosY * sinZ,                           -sinY,         0,
        sinX * sinY * cosZ - cosX * sinZ,        sinX * sinY * sinZ + cosX * cosZ,        sinX * cosY,   0,
        cosX * sinY * cosZ + sinX * sinZ,        cosX * sinY * sinZ - sinX * cosZ,        cosX * cosY,   0,
        0,                                     0,                                     0,             1
    ]);

    // Create a translation matrix that translates by the negative camera position.
    const translationMatrix = new Float32Array(16);
    translationMatrix.set([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        -cameraPosition[0], -cameraPosition[1], -cameraPosition[2], 1
    ]);

    // The view matrix is the product of the rotation matrix and the translation matrix:
    // view = R * T
    return multiplyMatrices(translationMatrix, rotationMatrix);
}



// Your existing multiplyMatrices function:
function multiplyMatrices(a, b) {
    const result = new Float32Array(16);
    for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
            result[i * 4 + j] = 0;
            for (let k = 0; k < 4; k++) {
                result[i * 4 + j] += a[i * 4 + k] * b[k * 4 + j];
            }
        }
    }
    return result;
}


function createModel(scale, rotation, translation) {
    // Convert degrees to radians
    const radians = rotation.map(deg => deg * Math.PI / 180);

    // Initialize the identity matrix
    let modelMatrix = new Float32Array(16);
    modelMatrix.set([
        1, 0, 0, 0, 
        0, 1, 0, 0, 
        0, 0, 1, 0, 
        0, 0, 0, 1
    ]);

    // Apply scale
    modelMatrix[0] *= scale[0];
    modelMatrix[5] *= scale[1];
    modelMatrix[10] *= scale[2];

    // Rotation matrices for each axis
    const cosX = Math.cos(radians[0]);
    const sinX = Math.sin(radians[0]);
    const cosY = Math.cos(radians[1]);
    const sinY = Math.sin(radians[1]);
    const cosZ = Math.cos(radians[2]);
    const sinZ = Math.sin(radians[2]);

    const rotationX = new Float32Array([
        1, 0,     0,    0,
        0, cosX, -sinX, 0,
        0, sinX,  cosX, 0,
        0, 0,     0,    1
    ]);

    const rotationY = new Float32Array([
        cosY,  0, sinY, 0,
        0,     1, 0,    0,
        -sinY, 0, cosY, 0,
        0,     0, 0,    1
    ]);

    const rotationZ = new Float32Array([
        cosZ, -sinZ, 0, 0,
        sinZ,  cosZ, 0, 0,
        0,     0,    1, 0,
        0,     0,    0, 1
    ]);

    // Multiply matrices: modelMatrix = modelMatrix * rotationX * rotationY * rotationZ
    modelMatrix = multiplyMatrices(modelMatrix, rotationX);
    modelMatrix = multiplyMatrices(modelMatrix, rotationY);
    modelMatrix = multiplyMatrices(modelMatrix, rotationZ);

    // Apply translation
    modelMatrix[12] += translation[0];
    modelMatrix[13] += translation[1];
    modelMatrix[14] += translation[2];

    return modelMatrix;
}

// Helper function to multiply 4x4 matrices (column-major)
function multiplyMatrices(a, b) {
    const result = new Float32Array(16);
    for (let row = 0; row < 4; ++row) {
        for (let col = 0; col < 4; ++col) {
            let sum = 0;
            for (let i = 0; i < 4; ++i) {
                sum += a[i * 4 + row] * b[col * 4 + i];
            }
            result[col * 4 + row] = sum;
        }
    }
    return result;
}

function multiplyMatrices(a, b) {
    const result = new Float32Array(16);

    for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
            result[i * 4 + j] = 0;
            for (let k = 0; k < 4; k++) {
                result[i * 4 + j] += a[i * 4 + k] * b[k * 4 + j];
            }
        }
    }

    return result;
}

function createQuat() {
    return [0, 0, 0, 1]; // [x, y, z, w]
}

function quatFromAxisAngle(axis, angle) {
    const half = angle / 2;
    const s = Math.sin(half);
    return [
        axis[0] * s,
        axis[1] * s,
        axis[2] * s,
        Math.cos(half)
    ];
}

function quatNormalize(q) {
    const len = Math.hypot(q[0], q[1], q[2], q[3]);
    return len > 0.00001 ? q.map(v => v / len) : [0, 0, 0, 1];
}

function quatMultiply(a, b) {
    const [ax, ay, az, aw] = a;
    const [bx, by, bz, bw] = b;
    return [
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz
    ];
}

function quatToMatrix(q) {
    const [x, y, z, w] = q;
    const xx = x * x, yy = y * y, zz = z * z;
    const xy = x * y, xz = x * z, yz = y * z;
    const wx = w * x, wy = w * y, wz = w * z;

    return new Float32Array([
        1 - 2 * (yy + zz), 2 * (xy + wz),     2 * (xz - wy),     0,
        2 * (xy - wz),     1 - 2 * (xx + zz), 2 * (yz + wx),     0,
        2 * (xz + wy),     2 * (yz - wx),     1 - 2 * (xx + yy), 0,
        0,                 0,                 0,                 1
    ]);
}

function createModelWithQuaternion(scale, rotationQuat, translation) {
    const scaleMatrix = new Float32Array([
        scale[0], 0, 0, 0,
        0, scale[1], 0, 0,
        0, 0, scale[2], 0,
        0, 0, 0, 1
    ]);

    const rotationMatrix = quatToMatrix(rotationQuat);

    const modelMatrix = multiplyMatrices(scaleMatrix, rotationMatrix);

    modelMatrix[12] += translation[0];
    modelMatrix[13] += translation[1];
    modelMatrix[14] += translation[2];

    return modelMatrix;
}

function normalize3(v) {
    const len = Math.hypot(v[0], v[1], v[2]);
    return len > 0.00001 ? [v[0]/len, v[1]/len, v[2]/len] : [0, 0, 0];
}

function cross3(a, b) {
    return [
        a[1]*b[2] - a[2]*b[1],
        a[2]*b[0] - a[0]*b[2],
        a[0]*b[1] - a[1]*b[0]
    ];
}

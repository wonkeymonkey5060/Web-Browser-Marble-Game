function loadOBJ(url) {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, false); // Load OBJ file synchronously
    xhr.send();

    if (xhr.status !== 200) {
        console.error('Failed to load the OBJ file');
        return null;
    }

    const objText = xhr.responseText;
    const positions = [];
    const texcoords = [];
    const normals = [];
    const positionData = [];
    const texcoordData = [];
    const normalData = [];
    const indices = [];
    const vertexMap = {}; // To track unique vertices

    const lines = objText.split('\n');
    
    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('#') || trimmed === '') continue;

        const parts = trimmed.split(/\s+/);
        const keyword = parts[0];

        if (keyword === 'v') {
            positions.push([parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3])]);
        } else if (keyword === 'vt') {
            texcoords.push([parseFloat(parts[1]), 1 - parseFloat(parts[2])]); // Flip V
        } else if (keyword === 'vn') {
            normals.push([parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3])]);
        } else if (keyword === 'f') {
            // If this face has more than 3 vertices, we need to triangulate it
            let faceVertices = parts.slice(1).map(v => v.split('/').map(x => parseInt(x) - 1));

            for (let i = 1; i < faceVertices.length - 1; i++) {
                const triangle = [faceVertices[0], faceVertices[i], faceVertices[i + 1]];

                for (const vertexData of triangle) {
                    const key = vertexData.join('/');

                    if (!(key in vertexMap)) {
                        positionData.push(...positions[vertexData[0]]);
                        if (vertexData[1] !== undefined && texcoords[vertexData[1]]) {
                            texcoordData.push(...texcoords[vertexData[1]]);
                        } else {
                            texcoordData.push(0, 0); // Default if no texcoords
                        }
                        if (vertexData[2] !== undefined && normals[vertexData[2]]) {
                            normalData.push(...normals[vertexData[2]]);
                        } else {
                            normalData.push(0, 0, 0); // Default if no normals
                        }

                        vertexMap[key] = positionData.length / 3 - 1;
                    }
                    indices.push(vertexMap[key]);
                }
            }
        }
    }

    console.log(`Loaded OBJ with ${positionData.length / 3} vertices and ${indices.length} indices.`);

    return {
        positions: new Float32Array(positionData),
        texcoords: new Float32Array(texcoordData),
        normals: new Float32Array(normalData),
        indices: new Uint16Array(indices),
        vertexCount: indices.length
    };
}

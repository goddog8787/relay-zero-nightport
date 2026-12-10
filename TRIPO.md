# First Light · Omaha coastal assets

The artist-supplied coastal FBX contained an entire scene on a rectangular base. The game extracts three raised details with their original UVs and PBR maps. The resulting asset is `assets/strand-props.glb`. The WebGL renderer instances the meshes across the beach according to the shared layout in `littoral.js`. Rapier uses simple colliders on the playable part of the beach.

The sand, bank, sky and breaking-wave textures are derived from supplied visual references. The bank follows a continuous relief mesh. Instanced ironwork, pebbles, grass and timber supplement the imported details. The ocean shader animates swells, wave normals, foam and sky highlights. A lighter Canvas renderer uses the same shoreline layout.

The landing craft, aid chest, and dispatch pouch have additional optional GLB slots in `tripo-omaha.json`.

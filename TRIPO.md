# First Light · Neptune Vanguard

The coastal FBX supplied by the artist contained a scene on a rectangular base. Three details with original UVs and PBR maps are in `assets/strand-props.glb`. The renderer instances them along the coast. Sand, bluffs, clouds and breaking-wave textures draw on the supplied references.

Seven wooden landing craft ride the animated water surface. Rapier applies buoyancy at four points on each hull. The same pier layout defines the visible deck, its ramp, the lift gate, mooring posts and collision geometry.

The infantry are original three-dimensional meshes. The close model has 15,536 triangles and the distance model has 3,496. Their fabric, kit, skin and helmet textures were baked from our earlier crew artwork. The browser shares geometry across figures and animates them individually. The Graphics setting changes the switching distance between the two meshes. The compatibility renderer uses directional character images.

The original optional single-file GLB overrides for the player’s boat and the two dockside supplies remain available through `tripo-omaha.json`.

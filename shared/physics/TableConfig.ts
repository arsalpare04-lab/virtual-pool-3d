export const width = 2.54;
export const headString = -width / 4;
export const depth = 1.27;
export const radius = .028575;
export const step = 1 / 240;
export const maxSimulationSeconds = 20;
export const pockets = [-width / 2, 0, width / 2].flatMap(x =>
  [-depth / 2, depth / 2].map(z => ({ x, z })));

export const jawRadius = .013;
export const pocketJaws = [-1, 1].flatMap(zSign => {
  const z = zSign * depth / 2;
  return [
    { x: -.075, z }, { x: .075, z },
    ...[-1, 1].flatMap(xSign => {
      const x = xSign * width / 2;
      return [{ x: x - xSign * .078, z }, { x, z: z - zSign * .078 }];
    }),
  ];
});

export const pocketNames = ['Head left', 'Head right', 'Side left', 'Side right', 'Foot left', 'Foot right'] as const;

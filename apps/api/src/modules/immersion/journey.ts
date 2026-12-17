import { BadRequestException } from '@nestjs/common';
import type { Database } from '../../infrastructure/database';

export async function readJourney(db: Database) {
  return await db.learningJourney.findUnique({where:{id:1}}) ||
    {id:1,spatialIndex:0,sceneIndex:0,alex:45,mia:30,choices:0};
}

export async function advanceSpatial(db: Database, expected: number) {
  const current = await db.learningJourney.upsert({where:{id:1},create:{id:1},update:{}});
  if (current.spatialIndex !== expected || expected >= 6) {
    throw new BadRequestException('关卡状态已更改，请刷新后重试');
  }
  const changed = await db.learningJourney.updateMany({
    where:{id:1,spatialIndex:expected},
    data:{spatialIndex:{increment:1}},
  });
  if (!changed.count) throw new BadRequestException('关卡状态已更改，请刷新后重试');
  return db.learningJourney.findUnique({where:{id:1}});
}

export async function resetSpatialJourney(db: Database) {
  return db.learningJourney.upsert({where:{id:1},create:{id:1},update:{spatialIndex:0}});
}

export async function applyLifeChoice(db: Database, scene: number, choice: number) {
  const changes = [[[8,0],[5,2],[-2,1]],[[2,10],[3,-1],[1,8]],[[9,2],[6,3],[0,0]],[[1,10],[0,3],[0,-1]],[[10,3],[5,2],[1,1]]];
  const current = await db.learningJourney.upsert({where:{id:1},create:{id:1},update:{}});
  if (current.sceneIndex !== scene) throw new BadRequestException('剧情已更新，请刷新后重试');
  const [a,m] = changes[scene][choice];
  const result = await db.learningJourney.updateMany({
    where:{id:1,sceneIndex:scene,choices:current.choices},
    data:{
      alex:Math.max(0,Math.min(100,current.alex+a)),
      mia:Math.max(0,Math.min(100,current.mia+m)),
      sceneIndex:Math.min(4,current.sceneIndex+1),
      choices:{increment:1},
    },
  });
  if (!result.count) throw new BadRequestException('剧情已更新，请刷新后重试');
  return db.learningJourney.findUnique({where:{id:1}});
}

export async function resetLifeJourney(db: Database) {
  return db.learningJourney.upsert({
    where:{id:1},create:{id:1},update:{sceneIndex:0,alex:45,mia:30,choices:0},
  });
}

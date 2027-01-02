import { Vector3 } from 'three';

// The build of a player, in metres. An angle of 0 faces +x, and 90 degrees faces -z (centre field).
export const ARM = { upper: 0.3, lower: 0.28 };
export const LEG = { upper: 0.46, lower: 0.46, ankle: 0.08 }; // ankle: height above the foot

export const facing = (angle) => new Vector3(Math.cos(angle), 0, -Math.sin(angle));
export const leftOf = (angle) => new Vector3(-Math.sin(angle), 0, -Math.cos(angle));

// sign: 1 for the left, -1 for the right.
export const shoulderJoint = (chest, turn, sign) =>
  chest.clone().addScaledVector(leftOf(turn), 0.2 * sign).add(new Vector3(0, 0.05, 0));
export const hipJoint = (hips, hipTurn, sign) => hips.clone().addScaledVector(leftOf(hipTurn), 0.1 * sign);

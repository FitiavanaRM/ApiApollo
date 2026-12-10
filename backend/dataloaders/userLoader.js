import DataLoader from "dataloader";
import User from "../models/User.js";

const loadUsers = async (userIds) => {
  const users = await User.find({ _id: { $in: userIds } });
  const usersById = new Map(
    users.map((user) => [user._id.toString(), user])
  );

  return userIds.map((userId) => usersById.get(userId.toString()) || null);
};

const createUserLoader = () =>
  new DataLoader(loadUsers, {
    cacheKeyFn: (userId) => userId.toString(),
  });

export default createUserLoader;

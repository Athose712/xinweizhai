// utils/api.js - 论坛相关API服务
const AV = require('../libs/av-core-min.js');

/**
 * 用户相关操作
 */
const UserService = {
  // 通过openid查找用户（简化版，避免权限问题）
  async findUserByOpenid(openid) {
    // 由于权限限制，直接返回null，让系统尝试创建新用户
    return null;
  },

  // 创建新用户（简化版，只保存基本字段）
  async createUser(userInfo, openid) {
    try {
      const user = new AV.User();
      user.set('username', `wx_${openid}`);
      user.set('password', openid);
      
      // 只保存用户名和密码，其他信息存储到UserProfile中
      const savedUser = await user.signUp();
      console.log('用户注册成功:', savedUser.get('username'));
      
      return savedUser;
    } catch (error) {
      console.error('创建用户失败:', error);
      // 如果用户已存在，尝试登录
      if (error.code === 202) {
        try {
          const existingUser = await AV.User.logIn(`wx_${openid}`, openid);
          console.log('用户登录成功:', existingUser.get('username'));
          return existingUser;
        } catch (loginError) {
          console.error('登录失败:', loginError);
          throw error;
        }
      }
      throw error;
    }
  },

  // 获取当前用户
  getCurrentUser() {
    return AV.User.current();
  }
};

/**
 * 用户资料相关操作
 */
const UserProfileService = {
  // 获取用户资料
  async getUserProfile(user) {
    try {
      const query = new AV.Query('UserProfile');
      query.equalTo('user', user);
      
      const currentUser = AV.User.current();
      if (currentUser) {
        return await query.first({ sessionToken: currentUser.getSessionToken() });
      } else {
        return await query.first();
      }
    } catch (error) {
      console.error('获取用户资料失败:', error);
      if (error.code === 101) {
        console.log('UserProfile表不存在，将在首次创建数据时自动创建');
        return null;
      } else if (error.code === 403) {
        console.log('UserProfile表权限不足，请检查LeanCloud控制台权限设置');
        return null;
      } else if (error.code === 401) {
        console.log('用户未登录或session过期');
        return null;
      }
      return null;
    }
  },

  // 创建或更新用户资料
  async saveUserProfile(user, profileData) {
    try {
      let userProfile = await this.getUserProfile(user);
      
      if (!userProfile) {
        userProfile = new AV.Object('UserProfile');
        userProfile.set('user', user);
      }

      // 更新基本资料数据
      userProfile.set('nickname', profileData.nickname || '');
      
      const currentUser = AV.User.current();
      if (currentUser) {
        return await userProfile.save(null, { sessionToken: currentUser.getSessionToken() });
      } else {
        return await userProfile.save();
      }
    } catch (error) {
      console.error('保存用户资料失败:', error);
      throw error;
    }
  }
};

/**
 * 图片上传相关操作
 */
const FileService = {
  // 上传图片到LeanCloud
  async uploadImage(imagePath, fileName = 'forum_image.jpg') {
    try {
      const file = new AV.File(fileName, {
        blob: {
          uri: imagePath,
        },
      });
      
      return await file.save();
    } catch (error) {
      console.error('上传图片失败:', error);
      throw error;
    }
  }
};

// 导出服务
module.exports = {
  UserService,
  UserProfileService,
  FileService
};

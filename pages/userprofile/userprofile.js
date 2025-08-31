// pages/userprofile/userprofile.js
const app = getApp();
const AV = require('../../libs/av-core-min.js');
const adapters = require('../../libs/leancloud-adapters-weapp.js');

Page({
  data: {
    loading: true,
    profile: {},       // 与 LeanCloud 字段一一对应
    maskedMobile: '',
    computedBMI: ''
  },

  onLoad() {
    // 初始化LeanCloud
    this.initLeanCloud();
  },

  // 初始化LeanCloud
  initLeanCloud() {
    try {
      AV.setAdapters(adapters);
      AV.init({
        appId: 'jgtT3GyCqPeWTIDfNKaNsLyO-gzGzoHsz',
        appKey: 'uyZERsgcLRLRikQXbNXbIieo',
        serverURL: 'https://jgtt3gyc.lc-cn-n1-shared.com'
      });
      console.log('LeanCloud 初始化完成 - userprofile页面');
    } catch (error) {
      console.error('LeanCloud 初始化失败:', error);
    }
  },

  onShow() {
    // 返回本页时刷新一次（编辑页返回）
    this.fetchProfile();
  },

  onPullDownRefresh() {
    this.fetchProfile().finally(() => wx.stopPullDownRefresh());
  },

  // 从 LeanCloud 拉取用户档案
  async fetchProfile() {
    console.log('开始获取用户档案...');
    this.setData({ loading: true });        //把页面data里面的loading设置为true，显示"加载中"
    try {
      const user = AV.User.current();
      if (!user) {
        console.log('用户未登录');
        wx.showToast({ title: '请先登录', icon: 'none' });
        this.setData({ 
          profile: {},
          maskedMobile: '未登录',
          loading: false 
        });
        return;
      }

      console.log('当前用户:', user.get('username'));

      // 约定数据库：Class 名为 UserProfile，字段见文末说明
      const UserProfile = AV.Object.extend('UserProfile');
      const query = new AV.Query(UserProfile);
      query.equalTo('user', user);
      const record = await query.first();

      console.log('查询到的用户档案:', record);

      // 若没有档案可自动创建一个空档案
      let profileObj = record;
      if (!record) {
        console.log('创建新的空用户档案');
        profileObj = new UserProfile();
        profileObj.set('user', user);
        await profileObj.save();
        console.log('新的空档案已创建');
      }

      const profile = {
        username: user.get('username') || '用户',
        mobile: user.get('mobile') || '',
        avatarUrl: user.get('avatarUrl') || '',
        gender: profileObj.get('gender') || '',
        height: profileObj.get('height') || '',
        age: profileObj.get('age') || '',
        weight: profileObj.get('weight') || '',
        bmi: profileObj.get('bmi') || '', 
        allergen: profileObj.get('allergen') || '',
        disease: profileObj.get('disease') || '',
        taste: profileObj.get('taste') || '',
        carnVeg: profileObj.get('carnVeg') || '',
        dietConcept: profileObj.get('dietConcept') || ''
      };

      console.log('最终档案数据:', profile);

      const maskedMobile = this.maskMobile(profile.mobile);
      const computedBMI = this.calcBMI(profile.height, profile.weight, profile.bmi);

      this.setData({ profile, maskedMobile, computedBMI, loading: false });
      console.log('页面数据更新完成');
    } catch (err) {
      console.error('获取用户档案失败:', err);
      wx.showToast({ title: '数据加载失败', icon: 'none' });
      this.setData({ 
        profile: {},
        maskedMobile: '',
        loading: false 
      });
    }
  },

  maskMobile(mobile) {
    if (!mobile || String(mobile).length < 7) return '未绑定手机号';
    const s = String(mobile);
    return s.slice(0, 3) + '******' + s.slice(-2);
  },

  calcBMI(height, weight, fallbackBmi) {
    if (height && weight) {
      const h = Number(height) / 100;
      const w = Number(weight);
      const bmi = (w / (h * h));
      return bmi ? bmi.toFixed(2) : (fallbackBmi || '');
    }
    return fallbackBmi || '';
  },

  // 头像点击：选择并上传
  onTapAvatar() {
    const that = this;
    wx.showActionSheet({
      itemList: ['从相册选择'],
      success() {
        wx.chooseImage()({
          count: 1,
          sizeType: ['compressed'],
          sourceType: ['album'],
          success: async (res) => {
            const filePath = res.tempFilePaths[0];
            try {
              wx.showLoading({ title: '上传中' });
              // 上传到 LeanCloud File
              const file = new AV.File('avatar.jpg', {
                blob: { uri: filePath }
              });
              const saved = await file.save();

              // 更新到 User 与页面
              const user = AV.User.current();
              user.set('avatarUrl', saved.url());
              await user.save();

              // 本地也更新
              this.setData({ 'profile.avatarUrl': saved.url() });
              wx.hideLoading();
              wx.showToast({ title: '已更新头像', icon: 'success' });
            } catch (e) {
              console.error(e);
              wx.hideLoading();
              wx.showToast({ title: '上传失败', icon: 'none' });
            }
          },
          fail() {}
        });
      }
    });
  },

  // 跳转到三个编辑页（示例路径）
  goEditBasic() {
    wx.navigateTo({ url: '/pages/edit-basic/index' });
  },
  goEditMedical() {
    wx.navigateTo({ url: '/pages/edit-medical/index' });
  },
  goEditDiet() {
    wx.navigateTo({ url: '/pages/edit-diet/index' });
  }
});
Page({
  data: {
    dietaryView: '',
    otherText: '',
    flavors: [
      { name: 'sour', label: '酸', rating: 0 },
      { name: 'sweet', label: '甜', rating: 0 },
      { name: 'bitter', label: '苦', rating: 0 },
      { name: 'spicy', label: '辣', rating: 0 },
      { name: 'salty', label: '咸', rating: 0 },
      { name: 'umami', label: '鲜', rating: 0 },
    ],
    meatVegRatio: 50,
    mainProgress: (1 / 6) * 100
  },
//针对rating的评分
//1-2：讨厌
//3：无明显偏好
//4-5：喜爱
  onLoad() {
    console.log('页面加载完成，初始数据:', this.data.flavors);
  },

  onShow() {
    console.log('页面显示，当前数据:', this.data.flavors);
    this.updateProgress();
  },

  handleDietaryChange(e) {
    this.setData({ dietaryView: e.detail.value }, this.updateProgress);
  },

  handleOtherInput(e) {
    this.setData({ otherText: e.detail.value }, this.updateProgress);
  },

  handleStarTap(e) {
    const flavor = e.currentTarget.dataset.flavor;
    const rating = parseInt(e.currentTarget.dataset.rating);
    
    console.log('星级点击 - 口味:', flavor, '评分:', rating);
    
    if (!flavor || !rating) {
      console.error('数据获取失败:', { flavor, rating });
      return;
    }
    
    // 更新对应口味的评分
    const newFlavors = this.data.flavors.map(f => {
      if (f.name === flavor) {
        const newRating = f.rating === rating ? 0 : rating;
        console.log(`${flavor} 评分从 ${f.rating} 变为 ${newRating}`);
        return { ...f, rating: newRating };
      }
      return f;
    });
    
    this.setData({
      flavors: newFlavors
    }, this.updateProgress);
  },

  handleRatioChange(e) {
    const value = parseInt(e.detail.value);
    this.setData({ 
      meatVegRatio: value 
    });
    console.log('滑动条值变化:', value); // 调试用
  },

  updateProgress() {
    const { dietaryView, otherText, flavors } = this.data;
    const isDietaryComplete =
      dietaryView !== '' &&
      (dietaryView !== 'other' || (dietaryView === 'other' && otherText.trim() !== ''));
    const areAllFlavorsRated = flavors.every(f => f.rating > 0);

    this.setData({
      mainProgress: isDietaryComplete && areAllFlavorsRated
        ? (2 / 6) * 100
        : (1 / 6) * 100
    });
  },

  goPrev() {
    wx.navigateBack({url: '/pages/index/index'});
  },
  //针对进度条：0-30%：爱吃素；31-70%：荤素均匀；71-100%：爱吃荤

  goNext() {
    // 保存当前页面数据到本地存储
    const storage = wx.getStorageSync('questionnaire_answers') || {};
    storage['wenjuan2'] = {
      dietaryView: this.data.dietaryView,
      otherText: this.data.otherText,
      flavors: this.data.flavors,
      meatVegRatio: this.data.meatVegRatio
    };
    wx.setStorageSync('questionnaire_answers', storage);
    
    wx.navigateTo({ url: '/pages/wenjuan3_1/wenjuan3_1' });
  }
});

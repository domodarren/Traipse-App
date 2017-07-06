// Ionic Starter App

// angular.module is a global place for creating, registering and retrieving Angular modules
// 'starter' is the name of this angular module example (also set in a <body> attribute in index.html)
// the 2nd parameter is an array of 'requires'
// 'starter.services' is found in services.js
// 'starter.controllers' is found in controllers.js


(function () {
  'use strict';

angular.module('traipse', ['ionic', 'traipse.services', 'uiGmapgoogle-maps', 'ui.bootstrap', 'ngStorage', 'ImgCache', 'traipse.directives', 'traipse.filters'], function($httpProvider) {
  // Use x-www-form-urlencoded Content-Type
  $httpProvider.defaults.headers.post['Content-Type'] = 'application/x-www-form-urlencoded;charset=utf-8';

  /**
   * The workhorse; converts an object to x-www-form-urlencoded serialization.
   * @param {Object} obj
   * @return {String}
   */
  var param = function(obj) {
    var query = '', name, value, fullSubName, subName, subValue, innerObj, i;

    for(name in obj) {
      value = obj[name];

      if(value instanceof Array) {
        for(i=0; i<value.length; ++i) {
          subValue = value[i];
          fullSubName = name + '[' + i + ']';
          innerObj = {};
          innerObj[fullSubName] = subValue;
          query += param(innerObj) + '&';
        }
      }
      else if(value instanceof Object) {
        for(subName in value) {
          subValue = value[subName];
          fullSubName = name + '[' + subName + ']';
          innerObj = {};
          innerObj[fullSubName] = subValue;
          query += param(innerObj) + '&';
        }
      }
      else if(value != undefined && value != null)
        query += encodeURIComponent(name) + '=' + encodeURIComponent(value) + '&';
    }

    return query.length ? query.substr(0, query.length - 1) : query;
  };

  // Override $http service's default transformRequest
  $httpProvider.defaults.transformRequest = [function(data) {
    return angular.isObject(data) && String(data) != '[object File]' ? param(data) : data;
  }];
})

.run(function($ionicPlatform, $rootScope, ImgCache, $localStorage) {
  $ionicPlatform.ready(function() {

    mixpanel.track("app started");

    // for form inputs)
    if (window.cordova && window.cordova.plugins.Keyboard) {
      cordova.plugins.Keyboard.hideKeyboardAccessoryBar(true);
    }
    if (window.StatusBar) {
      // org.apache.cordova.statusbar required
      StatusBar.styleLightContent();
    }

    $rootScope.mapLoaded = false;

    // clear out some cached things from previous run
    //console.log('clearing cached position stuff');
    $localStorage.currentTourId = -12;

    ImgCache.$init(function () {
      console.log('ImgCache init: success!');

      // from within this function you're now able to call other ImgCache methods
      // or you can wait for the ImgCacheReady event

    }, function () {
      console.log('ImgCache init: error! Check the log for errors');
    });
  });
})

.value('Constants', {
  //serverUrl: 'http://localhost:3000/', //dev
  serverUrl: 'https://traipseweb.herokuapp.com/', //TODO: change to www.traipse.co once prod changeover is complete
  //serverUrl: 'https://d1279lumsi91k0.cloudfront.net/', //staging CF
  googleWebClientId: '706265412352-dt11700fp8q4rj1oh2ta8mknvusaalcv.apps.googleusercontent.com'
})

.filter('id', function(){
  return function(input, id) {
    var filteredInput = {};
    angular.forEach(input, function(value, key){
      if (value.id == id){
        filteredInput = value;
      }
    });
    return filteredInput;
  };
})

.filter('ids', function(){
  return function(input, ids) {
    var filteredInput = [];
    angular.forEach(input, function(value, key){
      if (ids.indexOf(value.id) > -1){
        filteredInput.push(value);
      }
    });
    return filteredInput;
  };
})

.filter('orderedLocations', function(){
  return function(ids,storage) {
    var out = [];
    for(var i=0; i < ids.length; i++) {
      if(storage.locationIdMap[ids[i]]) {
        out.push(storage.locationIdMap[ids[i]]);
      }
    }
    return out;
  };
})

.filter('externalLinks', function() {
  return function(text) {
    return String(text).replace(/href=/gm, "class=\"ex-link\" href=");
  }
})

.config(function($stateProvider, $urlRouterProvider, uiGmapGoogleMapApiProvider, ImgCacheProvider) {

  uiGmapGoogleMapApiProvider.configure({
    key: 'AIzaSyD2RXPsOgjrrk4eUCoh00fJKeQ2d7oz-8s',
    v: '3'
  });

  ImgCacheProvider.setOptions({
    usePersistentCache: true
  });
  ImgCacheProvider.manualInit = true;

  // Ionic uses AngularUI Router which uses the concept of states
  // Learn more here: https://github.com/angular-ui/ui-router
  // Set up the various states which the app can be in.
  // Each state's controller can be found in controllers.js
  $stateProvider

  // setup an abstract state for the tabs directive
  .state('tab', {
    url: "/tab",
    abstract: true,
    templateUrl: "templates/tabs.html",
    controller: "TabsCtrl"
  })

  // Each tab has its own nav history stack:

  .state('tab.browse', {
    url: '/browse',
    views: {
      'tab-browse': {
        templateUrl: 'templates/tab-browse.html',
        controller: 'BrowseCtrl'
      }
    }
  })

  .state('tab.account', {
    url: '/account?tourId',
    views: {
      'tab-account': {
        templateUrl: 'templates/tab-account.html',
        controller: 'AccountCtrl'
      }
    }
  })

  .state('tab.tours', {
    url: '/tours',
    views: {
      'tab-tours': {
        templateUrl: 'templates/tab-tours.html',
        controller: 'MyToursCtrl'
      }
    }
  })

  .state('tour-detail', {
    url: '/tour/:tourId',
    templateUrl: 'templates/tour-detail.html',
    controller: 'TourDetailCtrl'
  })

  .state('location', {
    url: '/locations/:locationId/:tourId',
    templateUrl: 'templates/location.html',
    controller: 'LocationCtrl'
  })

  .state('faq', {
    url: '/faq',
    templateUrl: 'templates/faq.html',
    controller: 'FaqCtrl'
  });

  // if none of the above states are matched, use this as the fallback
  $urlRouterProvider.otherwise('/tab/browse');

});

})();

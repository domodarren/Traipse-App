(function () {
  'use strict';
  var app= angular.module('traipse');

app.controller('TabsCtrl', function($scope, $ionicPopup, $ionicPlatform, $localStorage, Constants) {

  $scope.$storage = $localStorage.$default({
    firstTimeBrowse: true,
    displayFilters: {
      toursOnly: true,
      allLocations: false
    },
    showMap: false,
    myData: {
      tours: [],
      locations: [],
      hints: [],
      challenges: [],
      points: 0,
      bonusHints: []
    },
    traipseData: {
      tours: [],
      locations: [],
      hints: [],
      challenges: [],
      areas: []
    }
  });

  // An alert dialog
  $scope.showAlert = function(title, message) {
    var alertPopup = $ionicPopup.alert({
      title: title,
      template: message
    });
    alertPopup.then(function(res) {
      console.log('Alert fired', message);
    });
  };

  $scope.openBrowser = function(url) {
    $ionicPlatform.ready(function() {
      if (ionic.Platform.isWebView()){
        cordova.InAppBrowser.open(Constants.serverUrl + url, "_system");
      }
    });
  };

  // if the device goes offline, show a message
  $ionicPlatform.ready(function() {

    function onOffline() {
      window.plugins.toast.showWithOptions(
      {
        message: "Network lost, reconnect to get new Traipse locations",
        duration: "short",
        position: "bottom",
        addPixelsY: -40  // added a negative value to move it up a bit (default 0)
      });
    }

    document.addEventListener("offline", onOffline, false);
  });

  
  
});

}());
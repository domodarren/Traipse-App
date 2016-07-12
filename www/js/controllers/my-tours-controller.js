(function () {
  'use strict';
  var app= angular.module('traipse');

app.controller('MyToursCtrl', function($scope, $state, TraipseData, MyData, idsFilter) {
  $scope.tours = idsFilter(TraipseData.all().tours, MyData.all().tours);
  $scope.locations = idsFilter(TraipseData.all().locations, MyData.all().locations);

  $scope.$on('$ionicView.beforeEnter', function(){
    $scope.myData = MyData.all();
    $scope.points = $scope.myData.points;
  });

  mixpanel.track("my tours view opened");

  $scope.goToAccount = function(){
    $state.go('tab.account');
  };
});

}());
